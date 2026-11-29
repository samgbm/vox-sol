"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ContactResolutionError, getContacts } from "@/lib/contacts";
import { firewallLog } from "@/lib/logger";
import {
  TransferExecutionError,
  TransferPreparationError,
  executePendingTransfer,
  prepareSolTransfer,
  type ExecutionReceipt,
  type PendingTransactionIntent,
} from "@/lib/solana-actions";

type Phase = "idle" | "preparing" | "ready" | "submitting" | "confirmed";

interface TransferFirewallContextValue {
  phase: Phase;
  intent: PendingTransactionIntent | null;
  receipt: ExecutionReceipt | null;
  error: string | null;
  errorSolscanUrl: string | null;
  prepareTransfer: (input: { recipientQuery: string; amountSol: number }) => Promise<void>;
  confirmTransfer: (override: boolean) => Promise<void>;
  cancel: () => void;
  notify: (message: string) => void;
}

const TransferFirewallContext = createContext<TransferFirewallContextValue | null>(null);

export function useTransferFirewall(): TransferFirewallContextValue {
  const value = useContext(TransferFirewallContext);
  if (!value) {
    throw new Error("Transfer firewall is unavailable");
  }
  return value;
}

export function TransferFirewallProvider({ children }: { children: ReactNode }) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const address = publicKey?.toBase58() ?? null;
  const [phase, setPhase] = useState<Phase>("idle");
  const [intent, setIntent] = useState<PendingTransactionIntent | null>(null);
  const [receipt, setReceipt] = useState<ExecutionReceipt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorSolscanUrl, setErrorSolscanUrl] = useState<string | null>(null);
  const generation = useRef(0);

  const visibleIntent = intent && address && intent.fromAddress === address ? intent : null;
  const visibleReceipt = visibleIntent ? receipt : null;
  const visiblePhase: Phase = visibleIntent
    ? phase === "preparing"
      ? "ready"
      : phase
    : phase === "preparing"
      ? "preparing"
      : "idle";

  const notify = useCallback((message: string) => {
    setError(message);
    setErrorSolscanUrl(null);
  }, []);

  const cancel = useCallback(() => {
    generation.current += 1;
    setIntent(null);
    setReceipt(null);
    setError(null);
    setErrorSolscanUrl(null);
    setPhase("idle");
  }, []);

  const prepareTransfer = useCallback(
    async (input: { recipientQuery: string; amountSol: number }) => {
      if (!publicKey) {
        setPhase("idle");
        setIntent(null);
        setReceipt(null);
        setErrorSolscanUrl(null);
        setError("Connect a Devnet wallet in Phantom before running a pre-flight check.");
        return;
      }

      const requestId = generation.current + 1;
      generation.current = requestId;
      setPhase("preparing");
      setError(null);
      setErrorSolscanUrl(null);
      setReceipt(null);
      setIntent(null);

      try {
        const next = await prepareSolTransfer({
          connection,
          fromPubkey: publicKey,
          recipientQuery: input.recipientQuery,
          amountSol: input.amountSol,
          contacts: getContacts(),
        });
        if (generation.current !== requestId) return;
        setIntent(next);
        setPhase("ready");
      } catch (caught) {
        if (generation.current !== requestId) return;
        const message = caught instanceof ContactResolutionError
          || caught instanceof TransferPreparationError
          || caught instanceof Error
          ? caught.message
          : "Pre-flight check failed";
        firewallLog.error("preflight_failed", { message });
        setIntent(null);
        setPhase("idle");
        setError(message);
      }
    },
    [connection, publicKey],
  );

  const confirmTransfer = useCallback(
    async (override: boolean) => {
      if (!visibleIntent) return;
      if (!publicKey || publicKey.toBase58() !== visibleIntent.fromAddress) {
        setError("Connect the same Devnet wallet that prepared this transfer.");
        return;
      }
      if (visibleIntent.verdict.requiresOverride && !override) {
        setError("Turn on Override Warning before signing this high-risk transfer.");
        return;
      }

      setPhase("submitting");
      setError(null);
      setErrorSolscanUrl(null);
      try {
        const nextReceipt = await executePendingTransfer({
          connection,
          sendTransaction,
          intent: visibleIntent,
        });
        setReceipt(nextReceipt);
        setPhase("confirmed");
      } catch (caught) {
        const solscanUrl = caught instanceof TransferExecutionError ? caught.solscanUrl : null;
        const message = caught instanceof Error ? caught.message : "Phantom signing failed";
        setError(message);
        setErrorSolscanUrl(solscanUrl);
        setPhase("ready");
      }
    },
    [connection, publicKey, sendTransaction, visibleIntent],
  );

  const value = useMemo<TransferFirewallContextValue>(
    () => ({
      phase: visiblePhase,
      intent: visibleIntent,
      receipt: visibleReceipt,
      error,
      errorSolscanUrl,
      prepareTransfer,
      confirmTransfer,
      cancel,
      notify,
    }),
    [
      cancel,
      confirmTransfer,
      error,
      errorSolscanUrl,
      notify,
      prepareTransfer,
      visibleIntent,
      visiblePhase,
      visibleReceipt,
    ],
  );

  return (
    <TransferFirewallContext.Provider value={value}>{children}</TransferFirewallContext.Provider>
  );
}
