import { connection } from "next/server";
import { z } from "zod";
import { isSolanaAddress } from "@/lib/contacts";
import { firewallLog } from "@/lib/logger";
import { fetchWalletActivity } from "@/lib/wallet-activity";

const querySchema = z.object({
  address: z.string().trim().refine(isSolanaAddress, "Invalid Solana address"),
});

export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    address: url.searchParams.get("address") ?? "",
  });
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid Solana address" },
      { status: 400 },
    );
  }

  try {
    const activity = await fetchWalletActivity(
      parsed.data.address,
      process.env.HELIUS_API_KEY,
    );
    return Response.json(activity);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Activity lookup failed";
    firewallLog.error("activity_failed", { message });
    return Response.json({ error: "Could not load Devnet activity" }, { status: 502 });
  }
}
