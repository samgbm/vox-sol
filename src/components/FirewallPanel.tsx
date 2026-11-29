"use client";

import { ExternalLink, Shield } from "lucide-react";
import { SafetyFirewallCard } from "@/components/SafetyFirewallCard";
import { useTransferFirewall } from "@/components/TransferFirewallProvider";
import { DEVNET_FAUCET_URL } from "@/lib/solana";

export function FirewallPanel() {
  const { phase, intent, receipt, error, errorSolscanUrl, confirmTransfer, cancel } =
    useTransferFirewall();

  return (
    <aside className="flex flex-col gap-4">
      <section className="rounded-3xl border border-zinc-800 bg-zinc-900/80 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-zinc-500 uppercase">
              Safety
            </p>
            <h2 className="mt-1 text-lg font-semibold text-zinc-50">Pre-Flight Safety Firewall</h2>
          </div>
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-950 text-zinc-300">
            <Shield className="h-5 w-5" aria-hidden />
          </span>
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-2xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm leading-6 text-rose-100"
          >
            {error}
            {errorSolscanUrl ? (
              <a
                href={errorSolscanUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 font-semibold text-rose-50 underline-offset-4 hover:underline"
              >
                View on Solscan (Devnet)
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </a>
            ) : null}
          </p>
        ) : null}

        {phase === "preparing" ? (
          <div className="mt-6 rounded-2xl border border-dashed border-cyan-300/30 bg-zinc-950/70 px-4 py-8 text-center">
            <p className="text-sm font-medium text-zinc-100">Simulating on Devnet…</p>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-zinc-500">
              Building the unsigned transfer and running the pre-flight simulation.
            </p>
          </div>
        ) : null}

        {intent ? (
          <SafetyFirewallCard
            key={intent.id}
            intent={intent}
            submitting={phase === "submitting"}
            receipt={receipt}
            onConfirm={(override) => {
              void confirmTransfer(override);
            }}
            onCancel={cancel}
          />
        ) : null}

        {phase !== "preparing" && !intent ? (
          <div className="mt-6 rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/70 px-4 py-8 text-center">
            <p className="text-sm font-medium text-zinc-200">Idle</p>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-zinc-500">
              No transaction is waiting for review. The safety card stays empty until a transfer is drafted.
            </p>
          </div>
        ) : null}
      </section>
      <a
        href={DEVNET_FAUCET_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-cyan-300/30 bg-cyan-300/10 px-4 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-300/15"
      >
        Devnet Faucet
        <ExternalLink className="h-4 w-4" aria-hidden />
      </a>
    </aside>
  );
}
