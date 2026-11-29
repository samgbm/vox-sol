import { AudioLines } from "lucide-react";
import { BalanceBadge } from "@/components/BalanceBadge";
import { ContactBook } from "@/components/ContactBook";
import { FirewallPanel } from "@/components/FirewallPanel";
import { QuickActionTester } from "@/components/QuickActionTester";
import { TransferFirewallProvider } from "@/components/TransferFirewallProvider";
import { VoiceStage } from "@/components/VoiceStage";
import { WalletButton } from "@/components/WalletButton";

export default function HomePage() {
  return (
    <TransferFirewallProvider>
      <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col px-4 py-4 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-4 rounded-3xl border border-zinc-800 bg-zinc-900/80 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-200">
              <AudioLines className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <p className="text-lg font-semibold tracking-tight text-zinc-50">VoxSol</p>
              <p className="text-xs text-zinc-400">Voice-first Solana co-pilot</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-10 items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 text-xs font-semibold tracking-wide text-emerald-200 uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" aria-hidden />
              Devnet
            </span>
            <BalanceBadge />
            <WalletButton />
          </div>
        </header>

        <QuickActionTester />

        <main className="mt-4 grid flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section className="flex min-h-[32rem] flex-col rounded-3xl border border-zinc-800 bg-zinc-900/50">
            <VoiceStage />
            <div className="mt-auto border-t border-zinc-800 px-4 py-4 sm:px-6">
              <ContactBook />
            </div>
          </section>
          <FirewallPanel />
        </main>
      </div>
    </TransferFirewallProvider>
  );
}
