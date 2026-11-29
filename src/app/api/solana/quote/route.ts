import { connection } from "next/server";
import { QuoteRequestError, fetchTokenQuote } from "@/lib/jupiter-quote";
import { firewallLog } from "@/lib/logger";

export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const from = url.searchParams.get("from") ?? "";
  const to = url.searchParams.get("to") ?? "";
  const amount = Number(url.searchParams.get("amount"));

  try {
    const quote = await fetchTokenQuote({
      from,
      to,
      amount,
      apiKey: process.env.JUPITER_API_KEY,
    });
    return Response.json(quote);
  } catch (error) {
    if (error instanceof QuoteRequestError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Quote lookup failed";
    firewallLog.error("quote_failed", { message });
    return Response.json({ error: "Could not load a swap quote" }, { status: 502 });
  }
}
