"use client";

import dynamic from "next/dynamic";

const WalletMultiButton = dynamic(
  async () => (await import("@solana/wallet-adapter")).WalletMultiButton,
  {
    ssr: false,
    loading: () => (
      <span className="inline-flex h-10 min-w-36 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 px-4 text-sm text-zinc-400">
        Wallet
      </span>
    ),
  },
);

export function WalletButton() {
  return <WalletMultiButton className="vox-wallet-button" aria-label="Connect wallet" />;
}
