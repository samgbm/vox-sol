"use client";

import {
  ConnectionProvider,
  WalletModalProvider,
  WalletProvider,
  useWallet,
  type WalletError,
} from "@solana/wallet-adapter";
import "@solana/wallet-adapter/styles.css";
import {
  useCallback,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { walletLog } from "@/lib/logger";
import { SOLANA_CHAIN, getSolanaRpcUrl } from "@/lib/solana";

const endpoint = getSolanaRpcUrl();

function WalletLifecycle() {
  const { connected, connecting, publicKey, wallet } = useWallet();
  const activeAddress = useRef<string | null>(null);

  useEffect(() => {
    const address = publicKey?.toBase58() ?? null;
    const walletName = wallet?.adapter.name ?? null;

    if (connecting) {
      walletLog.info("wallet_connecting", { wallet: walletName });
      return;
    }

    if (connected && address && address !== activeAddress.current) {
      activeAddress.current = address;
      walletLog.info("wallet_connected", { wallet: walletName, publicKey: address });
      return;
    }

    if (!connected && activeAddress.current) {
      walletLog.info("wallet_disconnected", { publicKey: activeAddress.current });
      activeAddress.current = null;
    }
  }, [connected, connecting, publicKey, wallet]);

  return null;
}

export function SolanaProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    walletLog.info("provider_ready", {
      endpoint,
      chain: SOLANA_CHAIN,
      autoConnect: true,
    });
  }, []);

  const onError = useCallback((error: WalletError, adapter?: { name: string }) => {
    walletLog.error("wallet_error", {
      name: error.name,
      message: error.message,
      wallet: adapter?.name ?? null,
    });
  }, []);

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider chain={SOLANA_CHAIN} autoConnect onError={onError}>
        <WalletModalProvider>
          <WalletLifecycle />
          {children}
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
