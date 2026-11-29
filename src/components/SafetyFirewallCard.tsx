"use client";

import { ExternalLink } from "lucide-react";
import { useState } from "react";
import type { ExecutionReceipt, PendingTransactionIntent } from "@/lib/solana-actions";
import { formatSol } from "@/lib/solana";
import type { RiskLevel } from "@/lib/firewall";

const TONE: Record<RiskLevel, { badge: string; badgeClass: string; frame: string }> = {
  GREEN: {
    badge: "SAFE - GREEN",
    badgeClass: "bg-emerald-400/15 text-emerald-200 ring-emerald-400/40",
    frame: "border-emerald-400/30",
  },
  YELLOW: {
    badge: "CAUTION - YELLOW",
    badgeClass: "bg-amber-400/15 text-amber-100 ring-amber-400/40",
    frame: "border-amber-400/30",
  },
  RED: {
    badge: "HIGH RISK - RED",
    badgeClass: "bg-rose-500/15 text-rose-100 ring-rose-400/40",
    frame: "border-rose-400/40",
  },
};

function HighlightedAddress({ address }: { address: string }) {
  const head = address.slice(0, 4);
  const tail = address.slice(-4);
  return (
    <span className="font-mono text-sm text-zinc-300">
      {head}
      <span className="text-zinc-600">…</span>
      <span className="rounded bg-cyan-300/15 px-1 font-semibold text-cyan-100">{tail}</span>
    </span>
  );
}

function formatFee(lamports: number, feeSol: number): string {
  const sol = feeSol.toLocaleString("en-US", { maximumFractionDigits: 9 });
  const units = lamports.toLocaleString("en-US");
  return `${sol} SOL (${units} lamports)`;
}

export function SafetyFirewallCard({
  intent,
  submitting,
  receipt,
  onConfirm,
  onCancel,
}: {
  intent: PendingTransactionIntent;
  submitting: boolean;
  receipt: ExecutionReceipt | null;
  onConfirm: (override: boolean) => void;
  onCancel: () => void;
}) {
  const [override, setOverride] = useState(false);
  const tone = TONE[intent.verdict.level];
  const locked = intent.verdict.requiresOverride && !override;
  const alias = intent.recipient.alias ?? "Unknown wallet";

  return (
    <article className={`mt-6 rounded-2xl border bg-zinc-950/80 p-4 ${tone.frame}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p
          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold tracking-[0.14em] ring-1 ${tone.badgeClass}`}
        >
          {tone.badge}
        </p>
        <p className="text-xs text-zinc-500">
          Simulated in {intent.simulation.latencyMs.toLocaleString("en-US")} ms
        </p>
      </div>

      <dl className="mt-4 grid gap-3 text-sm">
        <div className="flex items-start justify-between gap-3">
          <dt className="text-zinc-500">Recipient</dt>
          <dd className="text-right">
            <span className="block font-medium text-zinc-100">{alias}</span>
            <HighlightedAddress address={intent.recipient.address} />
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-zinc-500">Amount</dt>
          <dd className="font-medium tabular-nums text-zinc-100">
            {formatSol(intent.amountSol)} SOL
            <span className="mt-0.5 block text-xs font-normal text-zinc-500">
              of {formatSol(intent.balanceSol)} SOL
            </span>
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-zinc-500">Compute units</dt>
          <dd className="tabular-nums text-zinc-100">
            {intent.simulation.unitsConsumed == null
              ? "—"
              : intent.simulation.unitsConsumed.toLocaleString("en-US")}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-zinc-500">Network fee</dt>
          <dd className="text-right tabular-nums text-zinc-100">
            {formatFee(intent.simulation.feeLamports, intent.simulation.feeSol)}
          </dd>
        </div>
      </dl>

      <div className="mt-4">
        <h3 className="text-xs font-semibold tracking-[0.16em] text-zinc-500 uppercase">
          Risk flags
        </h3>
        <ul className="mt-2 space-y-2">
          {intent.verdict.reasons.map((reason) => (
            <li key={reason} className="text-sm leading-5 text-zinc-200">
              {reason}
            </li>
          ))}
        </ul>
        {intent.simulation.err ? (
          <p className="mt-3 text-xs leading-5 text-rose-200/90">{intent.simulation.err}</p>
        ) : null}
      </div>

      {receipt ? (
        <div className="mt-5 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4">
          <p className="text-sm font-semibold text-emerald-100">Confirmed</p>
          <p className="mt-1 text-sm text-emerald-50/80">
            New balance {formatSol(receipt.newBalanceSol)} SOL
          </p>
          <p className="mt-2">
            <HighlightedAddress address={receipt.signature} />
          </p>
          <a
            href={receipt.solscanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-300 px-4 text-sm font-semibold text-emerald-950"
          >
            View on Solscan (Devnet)
            <ExternalLink className="h-4 w-4" aria-hidden />
          </a>
          <button
            type="button"
            onClick={onCancel}
            className="mt-3 block text-sm font-medium text-zinc-300 underline-offset-4 hover:underline"
          >
            Close
          </button>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {intent.verdict.requiresOverride ? (
            <label className="flex items-center gap-3 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-3 text-sm text-rose-50">
              <input
                type="checkbox"
                checked={override}
                onChange={(event) => setOverride(event.target.checked)}
                className="h-4 w-4 accent-rose-300"
              />
              Override Warning
            </label>
          ) : null}
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              disabled={submitting || locked}
              onClick={() => onConfirm(override)}
              className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-cyan-300 px-4 text-sm font-semibold text-cyan-950 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {submitting ? "Waiting for Phantom…" : "Confirm & Sign in Phantom"}
            </button>
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="inline-flex h-11 items-center justify-center rounded-xl border border-zinc-700 px-4 text-sm font-semibold text-zinc-200 disabled:opacity-40"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
