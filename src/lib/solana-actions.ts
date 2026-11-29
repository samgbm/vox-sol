import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  type SimulatedTransactionResponse,
  type TransactionSignature,
} from "@solana/web3.js";
import {
  resolveContactOrAddress,
  type Contact,
  type ResolvedTarget,
} from "@/lib/contacts";
import { evaluateTransferRisk, type TransferRiskVerdict } from "@/lib/firewall";
import { firewallLog } from "@/lib/logger";
import { lamportsToSol, solToLamports } from "@/lib/solana";

const DEFAULT_FEE_LAMPORTS = BigInt(5_000);

export class TransferPreparationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TransferPreparationError";
  }
}

export class TransferExecutionError extends Error {
  readonly solscanUrl: string | null;

  constructor(message: string, solscanUrl: string | null = null) {
    super(message);
    this.name = "TransferExecutionError";
    this.solscanUrl = solscanUrl;
  }
}

export interface SimulationMetrics {
  ok: boolean;
  err: string | null;
  unitsConsumed: number | null;
  feeLamports: number;
  feeSol: number;
  latencyMs: number;
}

export interface PendingTransactionIntent {
  id: string;
  transaction: Transaction;
  fromAddress: string;
  recipient: ResolvedTarget;
  amountSol: number;
  amountLamports: bigint;
  balanceSol: number;
  recipientTransactionCount: number;
  simulation: SimulationMetrics;
  verdict: TransferRiskVerdict;
}

export interface ExecutionReceipt {
  signature: string;
  solscanUrl: string;
  newBalanceSol: number;
}

export interface PrepareSolTransferInput {
  connection: Connection;
  fromPubkey: PublicKey;
  recipientQuery: string;
  amountSol: number;
  contacts: readonly Contact[];
}

export function solscanTxUrl(signature: string): string {
  return `https://solscan.io/tx/${encodeURIComponent(signature)}?cluster=devnet`;
}

export function formatTransactionError(err: unknown): string {
  if (typeof err === "string" && err.trim()) return err;
  try {
    const text = JSON.stringify(err, (_key, value: unknown) =>
      typeof value === "bigint" ? value.toString() : value,
    );
    return text && text !== "null" ? text : "Simulation failed";
  } catch {
    return "Simulation failed";
  }
}

function rpcMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function asSignature(value: TransactionSignature | string): string {
  if (typeof value === "string" && value.length > 0 && !value.includes(",")) return value;
  throw new TransferExecutionError("Phantom did not return a transaction signature.");
}

export async function prepareSolTransfer(
  input: PrepareSolTransferInput,
): Promise<PendingTransactionIntent> {
  const { connection, fromPubkey, recipientQuery, amountSol, contacts } = input;
  if (!Number.isFinite(amountSol) || amountSol <= 0) {
    throw new TransferPreparationError("Enter a SOL amount greater than zero.");
  }

  const amountLamports = solToLamports(amountSol);
  if (amountLamports <= BigInt(0)) {
    throw new TransferPreparationError("Enter a SOL amount greater than zero.");
  }

  const recipient = resolveContactOrAddress(recipientQuery, contacts);
  const toPubkey = new PublicKey(recipient.address);
  firewallLog.info("preflight_started", {
    from: fromPubkey.toBase58(),
    recipient: recipient.address,
    alias: recipient.alias,
    amountSol,
  });

  let balanceLamports: bigint;
  let recipientTransactionCount: number;
  let latestBlockhash: Awaited<ReturnType<Connection["getLatestBlockhash"]>>;
  try {
    const [balance, signatures, latest] = await Promise.all([
      connection.getBalance(fromPubkey, "confirmed"),
      connection.getSignaturesForAddress(toPubkey, { limit: 1 }, "confirmed"),
      connection.getLatestBlockhash("confirmed"),
    ]);
    balanceLamports = balance;
    recipientTransactionCount = signatures.length;
    latestBlockhash = latest;
  } catch (error) {
    const message = rpcMessage(error, "Devnet RPC request failed");
    firewallLog.error("preflight_rpc_failed", { message });
    throw new TransferPreparationError(message);
  }

  const transaction = new Transaction({
    feePayer: fromPubkey,
    blockhash: latestBlockhash.blockhash,
    lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
  }).add(
    SystemProgram.transfer({
      fromPubkey,
      toPubkey,
      lamports: amountLamports,
    }),
  );

  const started = performance.now();
  let simulated: { value: SimulatedTransactionResponse } | null = null;
  let thrown: string | null = null;
  try {
    simulated = await connection.simulateTransaction(transaction);
  } catch (error) {
    thrown = rpcMessage(error, "Simulation failed");
  }
  const latencyMs = Math.round(performance.now() - started);

  const chainErr = simulated?.value.err ?? null;
  const simulationOk = simulated !== null && chainErr == null;
  const errText = chainErr != null ? formatTransactionError(chainErr) : thrown;

  let feeLamports = DEFAULT_FEE_LAMPORTS;
  if (simulated?.value.fee != null) {
    feeLamports = simulated.value.fee;
  } else {
    try {
      const estimated = await transaction.getEstimatedFee(connection);
      if (estimated != null) feeLamports = estimated;
    } catch (error) {
      firewallLog.warn("fee_estimate_failed", {
        message: rpcMessage(error, "Fee estimate failed"),
      });
    }
  }

  const units = simulated?.value.unitsConsumed;
  const verdict = evaluateTransferRisk({
    amountSol,
    balanceSol: lamportsToSol(balanceLamports),
    recipientKnown: recipient.alias !== null,
    recipientTransactionCount,
    simulationOk,
  });

  firewallLog.info("simulation_complete", {
    latencyMs,
    unitsConsumed: units == null ? null : Number(units),
    feeLamports: Number(feeLamports),
    verdict: verdict.level,
    reasons: verdict.reasons,
    simulationOk,
  });

  return {
    id: crypto.randomUUID(),
    transaction,
    fromAddress: fromPubkey.toBase58(),
    recipient,
    amountSol,
    amountLamports,
    balanceSol: lamportsToSol(balanceLamports),
    recipientTransactionCount,
    simulation: {
      ok: simulationOk,
      err: errText,
      unitsConsumed: units == null ? null : Number(units),
      feeLamports: Number(feeLamports),
      feeSol: lamportsToSol(feeLamports),
      latencyMs,
    },
    verdict,
  };
}

export async function executePendingTransfer(input: {
  connection: Connection;
  sendTransaction: (
    transaction: Transaction,
    connection: Connection,
  ) => Promise<TransactionSignature>;
  intent: PendingTransactionIntent;
}): Promise<ExecutionReceipt> {
  const { connection, sendTransaction, intent } = input;
  const blockhash = intent.transaction.recentBlockhash;
  const lastValidBlockHeight = intent.transaction.lastValidBlockHeight;
  if (!blockhash || lastValidBlockHeight == null) {
    throw new TransferExecutionError(
      "The unsigned transfer is missing a blockhash. Run the pre-flight check again.",
    );
  }

  firewallLog.info("transfer_signing", {
    from: intent.fromAddress,
    recipient: intent.recipient.address,
    amountSol: intent.amountSol,
    verdict: intent.verdict.level,
  });

  let signature: string | null = null;
  try {
    signature = asSignature(await sendTransaction(intent.transaction, connection));
    const confirmation = await connection.confirmTransaction(
      { signature, blockhash, lastValidBlockHeight },
      "confirmed",
    );
    if (confirmation.value.err) {
      throw new TransferExecutionError(
        `Devnet rejected the transfer: ${formatTransactionError(confirmation.value.err)}`,
        solscanTxUrl(signature),
      );
    }
    const lamports = await connection.getBalance(new PublicKey(intent.fromAddress), "confirmed");
    const receipt: ExecutionReceipt = {
      signature,
      solscanUrl: solscanTxUrl(signature),
      newBalanceSol: lamportsToSol(lamports),
    };
    firewallLog.info("transfer_confirmed", {
      signature,
      solscanUrl: receipt.solscanUrl,
      newBalanceSol: receipt.newBalanceSol,
    });
    return receipt;
  } catch (error) {
    if (error instanceof TransferExecutionError) {
      firewallLog.error("transfer_failed", {
        message: error.message,
        solscanUrl: error.solscanUrl,
      });
      throw error;
    }
    const message = rpcMessage(error, "Phantom signing failed");
    const wrapped = new TransferExecutionError(
      message,
      signature ? solscanTxUrl(signature) : null,
    );
    firewallLog.error("transfer_failed", {
      message: wrapped.message,
      solscanUrl: wrapped.solscanUrl,
    });
    throw wrapped;
  }
}
