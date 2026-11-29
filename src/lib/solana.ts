import { LAMPORTS_PER_SOL } from "@solana/web3.js";

export const DEVNET_RPC_URL = "https://api.devnet.solana.com";
export const DEVNET_FAUCET_URL = "https://faucet.solana.com/";
export const SOLANA_CHAIN = "solana:devnet" as const;
export const SOLANA_NETWORK = "solana-devnet" as const;

export function getSolanaRpcUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.trim();
  if (configured) return configured;
  return DEVNET_RPC_URL;
}

export function lamportsToSol(lamports: bigint | number): number {
  return Number(lamports) / LAMPORTS_PER_SOL;
}

export function solToLamports(amountSol: number): bigint {
  if (!Number.isFinite(amountSol) || amountSol < 0) {
    throw new Error("SOL amount must be a finite number greater than or equal to zero");
  }
  const lamports = Math.round(amountSol * LAMPORTS_PER_SOL);
  if (!Number.isSafeInteger(lamports)) {
    throw new Error("SOL amount is out of range");
  }
  return BigInt(lamports);
}

export function formatSol(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  }).format(amount);
}
