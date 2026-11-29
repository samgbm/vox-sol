export type RiskLevel = "GREEN" | "YELLOW" | "RED";

export const RISK_REASONS = {
  exceedsHalfBalance: "Transfer is more than 50% of the current SOL balance.",
  simulationFailed: "Simulation failed.",
  freshRecipient:
    "Recipient has no prior transactions and the transfer is above 0.1 SOL.",
  unknownRecipient: "Recipient is not in the Contact Book.",
  largeShare: "Transfer is between 25% and 50% of the current SOL balance.",
  withinSafeLimit:
    "Known contact, simulation succeeded, and the transfer is at or below 25% of the balance.",
} as const;

export interface TransferRiskParams {
  amountSol: number;
  balanceSol: number;
  recipientKnown: boolean;
  recipientTransactionCount: number;
  simulationOk: boolean;
}

export interface TransferRiskVerdict {
  level: RiskLevel;
  reasons: string[];
  requiresOverride: boolean;
  spokenSummary: string;
}

function balanceShare(amountSol: number, balanceSol: number): number {
  if (!(balanceSol > 0)) {
    return amountSol > 0 ? Number.POSITIVE_INFINITY : 0;
  }
  return amountSol / balanceSol;
}

export function evaluateTransferRisk(params: TransferRiskParams): TransferRiskVerdict {
  const share = balanceShare(params.amountSol, params.balanceSol);
  const red: string[] = [];
  const yellow: string[] = [];

  if (share > 0.5) red.push(RISK_REASONS.exceedsHalfBalance);
  if (!params.simulationOk) red.push(RISK_REASONS.simulationFailed);
  if (params.recipientTransactionCount === 0 && params.amountSol > 0.1) {
    red.push(RISK_REASONS.freshRecipient);
  }
  if (!params.recipientKnown) yellow.push(RISK_REASONS.unknownRecipient);
  if (share > 0.25 && share <= 0.5) yellow.push(RISK_REASONS.largeShare);

  if (red.length > 0) {
    const reasons = [...red, ...yellow];
    return {
      level: "RED",
      reasons,
      requiresOverride: true,
      spokenSummary: `High risk. This transfer stays blocked until you explicitly override. ${reasons.join(" ")}`,
    };
  }

  if (yellow.length > 0) {
    return {
      level: "YELLOW",
      reasons: yellow,
      requiresOverride: false,
      spokenSummary: `Caution. ${yellow.join(" ")}`,
    };
  }

  return {
    level: "GREEN",
    reasons: [RISK_REASONS.withinSafeLimit],
    requiresOverride: false,
    spokenSummary: `Safe. ${RISK_REASONS.withinSafeLimit}`,
  };
}
