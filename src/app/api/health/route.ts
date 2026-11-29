import { connection } from "next/server";
import { SOLANA_NETWORK } from "@/lib/solana";

export async function GET() {
  await connection();

  return Response.json({
    status: "ok",
    network: SOLANA_NETWORK,
    timestamp: new Date().toISOString(),
    envReady: {
      elevenlabs: Boolean(process.env.ELEVENLABS_API_KEY),
      rpc: Boolean(process.env.NEXT_PUBLIC_SOLANA_RPC_URL),
    },
  });
}
