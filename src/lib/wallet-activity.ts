import {
  Connection,
  PublicKey,
  type ConfirmedSignatureInfo,
  type ParsedInstruction,
  type ParsedTransactionWithMeta,
  type PartiallyDecodedInstruction,
} from "@solana/web3.js";
import { z } from "zod";
import { firewallLog } from "@/lib/logger";
import { getSolanaRpcUrl, lamportsToSol } from "@/lib/solana";
import { solscanTxUrl } from "@/lib/solana-actions";

const ACTIVITY_LIMIT = 5;

const heliusTransactionSchema = z.object({
  signature: z.string().min(1),
  description: z.string().optional(),
  type: z.string().optional(),
  timestamp: z.number().nullable().optional(),
  transactionError: z.unknown().optional(),
  nativeTransfers: z
    .array(
      z.object({
        amount: z.number().optional(),
        toUserAccount: z.string().optional(),
      }),
    )
    .optional(),
});

export interface ActivitySummary {
  signature: string;
  summary: string;
  timestamp: string | null;
  status: "success" | "failed";
  solscanUrl: string;
}

export interface ActivityResponse {
  address: string;
  source: "helius" | "rpc";
  transactions: ActivitySummary[];
}

function redactSecrets(message: string): string {
  return message.replace(/api-key=[^&\s]+/gi, "api-key=redacted");
}

function timestampFromUnix(value: number | bigint | null | undefined): string | null {
  if (value == null) return null;
  const numeric = typeof value === "bigint" ? Number(value) : value;
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  const millis = numeric > 10_000_000_000 ? numeric : numeric * 1000;
  return new Date(millis).toISOString();
}

function heliusSummary(tx: z.infer<typeof heliusTransactionSchema>): string {
  const description = tx.description?.trim();
  if (description) return description;
  const transfer = tx.nativeTransfers?.find((item) => item.amount != null);
  if (transfer?.amount != null) {
    const sol = lamportsToSol(transfer.amount);
    const destination = transfer.toUserAccount ? ` to ${transfer.toUserAccount}` : "";
    return `Transferred ${sol} SOL${destination}`;
  }
  if (tx.type) return tx.type.replace(/_/g, " ").toLowerCase();
  return "Confirmed Devnet transaction";
}

async function fetchHeliusActivity(
  address: string,
  apiKey: string,
): Promise<ActivityResponse | null> {
  const endpoint = new URL(
    `https://api-devnet.helius.xyz/v0/addresses/${encodeURIComponent(address)}/transactions`,
  );
  endpoint.searchParams.set("api-key", apiKey);
  endpoint.searchParams.set("limit", String(ACTIVITY_LIMIT));

  try {
    const response = await fetch(endpoint, {
      cache: "no-store",
      headers: { accept: "application/json" },
    });
    if (!response.ok) {
      firewallLog.warn("activity_helius_rejected", { status: response.status });
      return null;
    }
    const body: unknown = await response.json();
    if (!Array.isArray(body)) return null;

    const transactions = body.flatMap((entry) => {
      const parsed = heliusTransactionSchema.safeParse(entry);
      if (!parsed.success) return [];
      const failed = parsed.data.transactionError != null;
      return [
        {
          signature: parsed.data.signature,
          summary: heliusSummary(parsed.data),
          timestamp: timestampFromUnix(parsed.data.timestamp),
          status: failed ? "failed" : "success",
          solscanUrl: solscanTxUrl(parsed.data.signature),
        } satisfies ActivitySummary,
      ];
    });

    return { address, source: "helius", transactions: transactions.slice(0, ACTIVITY_LIMIT) };
  } catch (error) {
    firewallLog.warn("activity_helius_failed", {
      message: redactSecrets(error instanceof Error ? error.message : "Helius request failed"),
    });
    return null;
  }
}

function asLamports(value: unknown): bigint | null {
  if (typeof value === "bigint") return value;
  if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) return BigInt(value);
  if (typeof value === "string" && /^\d+$/.test(value)) return BigInt(value);
  return null;
}

function instructionSummary(
  instruction: ParsedInstruction | PartiallyDecodedInstruction,
): string | null {
  if (!("parsed" in instruction) || !instruction.parsed || typeof instruction.parsed !== "object") {
    return `Invoked ${instruction.programId.toBase58()}`;
  }
  const parsed = instruction.parsed as { type?: unknown; info?: unknown };
  const type = typeof parsed.type === "string" ? parsed.type : "instruction";
  const info = parsed.info && typeof parsed.info === "object"
    ? parsed.info as Record<string, unknown>
    : {};
  const lamports = asLamports(info.lamports);
  if (type === "transfer" && lamports != null) {
    const destination = typeof info.destination === "string" ? ` to ${info.destination}` : "";
    return `Transferred ${lamportsToSol(lamports)} SOL${destination}`;
  }
  const tokenAmount = info.tokenAmount;
  if (type === "transferChecked" && tokenAmount && typeof tokenAmount === "object") {
    const uiAmount = "uiAmountString" in tokenAmount ? tokenAmount.uiAmountString : null;
    const mint = typeof info.mint === "string" ? info.mint : "token";
    return `Transferred ${typeof uiAmount === "string" ? uiAmount : "tokens"} of ${mint}`;
  }
  return type.replace(/([A-Z])/g, " $1").trim();
}

function summarizeParsed(
  info: ConfirmedSignatureInfo,
  parsed: ParsedTransactionWithMeta | null,
): ActivitySummary {
  const meta = info as ConfirmedSignatureInfo & {
    err?: unknown;
    blockTime?: bigint | number | null;
    memo?: string | null;
  };
  const instructions = parsed?.transaction.message.instructions ?? [];
  const parts = instructions
    .map((instruction) => instructionSummary(instruction))
    .filter((part): part is string => Boolean(part));
  const failed = meta.err != null || parsed?.meta?.err != null;
  const summary = parts.slice(0, 2).join("; ")
    || (typeof meta.memo === "string" && meta.memo.trim() ? meta.memo.trim() : "")
    || (failed ? "Failed Devnet transaction" : "Confirmed Devnet transaction");

  return {
    signature: info.signature,
    summary,
    timestamp: timestampFromUnix(parsed?.blockTime ?? meta.blockTime),
    status: failed ? "failed" : "success",
    solscanUrl: solscanTxUrl(info.signature),
  };
}

async function fetchRpcActivity(address: string): Promise<ActivityResponse> {
  const connection = new Connection(getSolanaRpcUrl(), "confirmed");
  const pubkey = new PublicKey(address);
  const signatures = await connection.getSignaturesForAddress(pubkey, { limit: ACTIVITY_LIMIT });
  if (signatures.length === 0) {
    return { address, source: "rpc", transactions: [] };
  }
  const parsed = await connection.getParsedTransactions(
    signatures.map((info) => info.signature),
    { commitment: "confirmed", maxSupportedTransactionVersion: 0 },
  );
  return {
    address,
    source: "rpc",
    transactions: signatures.map((info, index) => summarizeParsed(info, parsed[index] ?? null)),
  };
}

export async function fetchWalletActivity(
  address: string,
  heliusApiKey?: string,
): Promise<ActivityResponse> {
  const apiKey = heliusApiKey?.trim();
  if (apiKey) {
    const helius = await fetchHeliusActivity(address, apiKey);
    if (helius) {
      firewallLog.info("activity_complete", {
        address,
        source: "helius",
        count: helius.transactions.length,
      });
      return helius;
    }
    firewallLog.warn("activity_helius_fallback", { address });
  }

  const rpc = await fetchRpcActivity(address);
  firewallLog.info("activity_complete", {
    address,
    source: "rpc",
    count: rpc.transactions.length,
  });
  return rpc;
}
