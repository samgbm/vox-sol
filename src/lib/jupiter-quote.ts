import { firewallLog } from "@/lib/logger";

const MINTS = {
  SOL: {
    mint: "So11111111111111111111111111111111111111112",
    decimals: 9,
  },
  USDC: {
    mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    decimals: 6,
  },
} as const;

type QuoteSymbol = keyof typeof MINTS;

export class QuoteRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QuoteRequestError";
  }
}

export interface TokenQuote {
  inputAmount: number;
  outputAmount: number | null;
  priceImpactPct: number | null;
  routeLabel: string;
  mocked: boolean;
}

function isQuoteSymbol(value: string): value is QuoteSymbol {
  return value === "SOL" || value === "USDC";
}

function toAtomic(amount: number, decimals: number): bigint {
  const scaled = Math.round(amount * 10 ** decimals);
  if (!Number.isSafeInteger(scaled) || scaled <= 0) {
    throw new QuoteRequestError("Amount is out of range");
  }
  return BigInt(scaled);
}

function atomicToUi(raw: string | number, decimals: number): number | null {
  const text = String(raw);
  if (!/^\d+$/.test(text)) return null;
  const scale = BigInt(10) ** BigInt(decimals);
  const value = BigInt(text);
  const whole = value / scale;
  const fraction = value % scale;
  const ui = Number(`${whole}.${fraction.toString().padStart(decimals, "0")}`);
  return Number.isFinite(ui) ? ui : null;
}

function routeLabel(record: Record<string, unknown>): string {
  if (typeof record.router === "string" && record.router.trim()) return record.router;
  if (!Array.isArray(record.routePlan)) return "Jupiter";
  const labels = record.routePlan.flatMap((hop) => {
    if (!hop || typeof hop !== "object" || !("swapInfo" in hop)) return [];
    const swapInfo = hop.swapInfo;
    if (!swapInfo || typeof swapInfo !== "object" || !("label" in swapInfo)) return [];
    return typeof swapInfo.label === "string" && swapInfo.label ? [swapInfo.label] : [];
  });
  return labels.length > 0 ? [...new Set(labels)].join(" → ") : "Jupiter";
}

export function parseJupiterQuote(
  body: unknown,
  inputAmount: number,
  outputDecimals: number,
): TokenQuote | null {
  if (!body || typeof body !== "object") return null;
  const record = body as Record<string, unknown>;
  const outRaw = record.outAmount ?? record.outputAmount;
  if (typeof outRaw !== "string" && typeof outRaw !== "number") return null;
  const outputAmount = atomicToUi(outRaw, outputDecimals);
  if (outputAmount == null) return null;
  const impactRaw = record.priceImpactPct ?? record.priceImpact;
  const impact = typeof impactRaw === "string" || typeof impactRaw === "number"
    ? Number(impactRaw)
    : null;
  return {
    inputAmount,
    outputAmount,
    priceImpactPct: impact != null && Number.isFinite(impact) ? impact : null,
    routeLabel: routeLabel(record),
    mocked: false,
  };
}

function mockQuote(inputAmount: number): TokenQuote {
  return {
    inputAmount,
    outputAmount: null,
    priceImpactPct: null,
    routeLabel: "Jupiter unavailable",
    mocked: true,
  };
}

export async function fetchTokenQuote(input: {
  from: string;
  to: string;
  amount: number;
  apiKey?: string;
}): Promise<TokenQuote> {
  const from = input.from.trim().toUpperCase();
  const to = input.to.trim().toUpperCase();
  if (!isQuoteSymbol(from) || !isQuoteSymbol(to)) {
    throw new QuoteRequestError("Quotes currently support SOL and USDC.");
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0 || input.amount > 1_000_000) {
    throw new QuoteRequestError("Amount must be greater than zero.");
  }

  const inputMint = MINTS[from];
  const outputMint = MINTS[to];
  const params = new URLSearchParams({
    inputMint: inputMint.mint,
    outputMint: outputMint.mint,
    amount: toAtomic(input.amount, inputMint.decimals).toString(),
  });
  const apiKey = input.apiKey?.trim();
  const headers = (withKey: boolean): HeadersInit =>
    withKey && apiKey
      ? { accept: "application/json", "x-api-key": apiKey }
      : { accept: "application/json" };
  const attempts: Array<{ url: string; headers: HeadersInit }> = [
    {
      url: `https://api.jup.ag/swap/v2/order?${params}`,
      headers: headers(true),
    },
    {
      url: `https://lite-api.jup.ag/swap/v1/quote?${params}`,
      headers: headers(false),
    },
    {
      url: `https://api.jup.ag/swap/v1/quote?${params}`,
      headers: headers(true),
    },
  ];

  for (const attempt of attempts) {
    try {
      const response = await fetch(attempt.url, {
        cache: "no-store",
        headers: attempt.headers,
        signal: AbortSignal.timeout(6_000),
      });
      if (!response.ok) {
        firewallLog.warn("quote_upstream_rejected", { status: response.status });
        continue;
      }
      const parsed = parseJupiterQuote(await response.json(), input.amount, outputMint.decimals);
      if (!parsed) continue;
      firewallLog.info("quote_complete", {
        from,
        to,
        amount: input.amount,
        mocked: false,
        routeLabel: parsed.routeLabel,
        priceImpactPct: parsed.priceImpactPct,
      });
      return parsed;
    } catch (error) {
      firewallLog.warn("quote_upstream_failed", {
        message: error instanceof Error ? error.message : "Jupiter request failed",
      });
    }
  }

  firewallLog.warn("quote_mock_fallback", { from, to, amount: input.amount });
  return mockQuote(input.amount);
}
