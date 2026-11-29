"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useTransferFirewall } from "@/components/TransferFirewallProvider";
import { lamportsToSol } from "@/lib/solana";

/** On-curve address that is not in the Contact Book, so the unknown-recipient rule is deterministic. */
const RISKY_UNKNOWN_ADDRESS = "9VZgy7yYUhKyQ4kJ4HmH2UyGgwCrkfwu8o2GJd9Eiob9";

export function QuickActionTester() {
  const [open, setOpen] = useState(true);
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const { phase, prepareTransfer, notify } = useTransferFirewall();
  const busy = phase === "preparing" || phase === "submitting";

  return (
    <section className="mt-4 rounded-3xl border border-zinc-800 bg-zinc-900/80">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left sm:px-5"
      >
        <span>
          <span className="block text-sm font-semibold text-zinc-100">Quick Action Tester</span>
          <span className="block text-xs text-zinc-500">
            Devnet simulation only. Nothing is signed until you confirm in Phantom.
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-zinc-400 transition ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open ? (
        <div className="flex flex-col gap-2 border-t border-zinc-800 px-4 py-3 sm:flex-row sm:px-5">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              void prepareTransfer({ recipientQuery: "Alex", amountSol: 0.01 });
            }}
            className="inline-flex h-11 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 text-sm font-semibold text-emerald-100 disabled:opacity-40"
          >
            Test Safe: 0.01 SOL to Alex
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              void (async () => {
                if (!publicKey) {
                  await prepareTransfer({
                    recipientQuery: RISKY_UNKNOWN_ADDRESS,
                    amountSol: 0.85,
                  });
                  return;
                }
                try {
                  const lamports = await connection.getBalance(publicKey, "confirmed");
                  const amountLamports = (lamports * BigInt(85)) / BigInt(100);
                  if (amountLamports <= BigInt(0)) {
                    notify(
                      "This wallet has no Devnet SOL. Use the Devnet faucet, then run the risky test again.",
                    );
                    return;
                  }
                  await prepareTransfer({
                    recipientQuery: RISKY_UNKNOWN_ADDRESS,
                    amountSol: lamportsToSol(amountLamports),
                  });
                } catch (error) {
                  notify(error instanceof Error ? error.message : "Could not read the Devnet balance");
                }
              })();
            }}
            className="inline-flex h-11 items-center justify-center rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 text-sm font-semibold text-rose-100 disabled:opacity-40"
          >
            Test Risky: 85% SOL to Unknown_Wallet
          </button>
        </div>
      ) : null}
    </section>
  );
}
