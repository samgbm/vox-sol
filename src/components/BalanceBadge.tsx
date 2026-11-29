"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter";
import { PublicKey } from "@solana/web3.js";
import { useEffect, useState } from "react";
import { walletLog } from "@/lib/logger";
import { formatSol, lamportsToSol } from "@/lib/solana";

const REFRESH_MS = 15_000;

export function BalanceBadge() {
  const { connection } = useConnection();
  const { publicKey, connected } = useWallet();
  const address = publicKey?.toBase58() ?? null;
  const [snapshot, setSnapshot] = useState<{ address: string; balance: number } | null>(null);
  const [failedAddress, setFailedAddress] = useState<string | null>(null);
  const liveBalance = connected && snapshot?.address === address ? snapshot.balance : null;
  const failed = connected && failedAddress === address && liveBalance === null;

  useEffect(() => {
    if (!connected || !address) return;

    let cancelled = false;
    let receivedBalance = false;
    const currentKey = new PublicKey(address);
    const watchedAddress = address;

    const publish = (balance: number) => {
      if (cancelled) return;
      receivedBalance = true;
      setSnapshot({ address: watchedAddress, balance });
      setFailedAddress(null);
    };

    const load = async (reason: "connect" | "poll") => {
      if (reason !== "poll") {
        walletLog.info("rpc_get_balance", {
          endpoint: connection.rpcEndpoint,
          publicKey: watchedAddress,
          reason,
        });
      }
      try {
        const lamports = await connection.getBalance(currentKey, "confirmed");
        publish(lamportsToSol(lamports));
      } catch (error) {
        if (cancelled || receivedBalance) return;
        setFailedAddress(watchedAddress);
        walletLog.error("rpc_get_balance_failed", {
          publicKey: watchedAddress,
          reason,
          message: error instanceof Error ? error.message : "Unknown RPC error",
        });
      }
    };

    void load("connect");

    let subscription: number | null = null;
    try {
      subscription = connection.onAccountChange(
        currentKey,
        (account) => {
          publish(lamportsToSol(account.lamports));
          walletLog.info("rpc_account_change", {
            publicKey: watchedAddress,
            lamports: account.lamports.toString(),
          });
        },
        { commitment: "confirmed" },
      );
    } catch (error) {
      walletLog.warn("rpc_subscribe_failed", {
        publicKey: watchedAddress,
        message: error instanceof Error ? error.message : "Unknown subscription error",
      });
    }

    const timer = window.setInterval(() => {
      void load("poll");
    }, REFRESH_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      if (subscription !== null) {
        void connection.removeAccountChangeListener(subscription);
      }
    };
  }, [address, connected, connection]);

  const label = !connected || !address
    ? "— SOL"
    : failed
      ? "RPC unavailable"
      : liveBalance === null
        ? "Loading SOL"
        : `${formatSol(liveBalance)} SOL`;

  return (
    <span
      className="inline-flex h-10 items-center rounded-full border border-zinc-700 bg-zinc-900 px-3 text-sm font-medium tabular-nums text-zinc-100"
      aria-live="polite"
    >
      <span className="mr-2 h-1.5 w-1.5 rounded-full bg-cyan-300" aria-hidden />
      {label}
    </span>
  );
}
