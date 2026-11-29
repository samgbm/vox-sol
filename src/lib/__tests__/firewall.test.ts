import { describe, expect, it } from "vitest";
import { RISK_REASONS, evaluateTransferRisk } from "../firewall";

const safeBase = {
  amountSol: 0.01,
  balanceSol: 1,
  recipientKnown: true,
  recipientTransactionCount: 1,
  simulationOk: true,
};

describe("evaluateTransferRisk", () => {
  it("returns GREEN for a known contact inside the safe balance share", () => {
    const verdict = evaluateTransferRisk(safeBase);

    expect(verdict.level).toBe("GREEN");
    expect(verdict.requiresOverride).toBe(false);
    expect(verdict.reasons).toEqual([RISK_REASONS.withinSafeLimit]);
    expect(verdict.spokenSummary.startsWith("Safe.")).toBe(true);
    expect(verdict.spokenSummary).toContain(RISK_REASONS.withinSafeLimit);
  });

  it("treats exactly 25% of the balance as GREEN and exactly 50% as YELLOW", () => {
    expect(
      evaluateTransferRisk({
        ...safeBase,
        amountSol: 1,
        balanceSol: 4,
      }).level,
    ).toBe("GREEN");

    const halfway = evaluateTransferRisk({
      ...safeBase,
      amountSol: 1,
      balanceSol: 2,
    });
    expect(halfway.level).toBe("YELLOW");
    expect(halfway.requiresOverride).toBe(false);
    expect(halfway.reasons).toEqual([RISK_REASONS.largeShare]);
    expect(halfway.spokenSummary.startsWith("Caution.")).toBe(true);
  });

  it("returns YELLOW for an unknown recipient and for a 25 to 50 percent transfer", () => {
    const unknown = evaluateTransferRisk({
      ...safeBase,
      recipientKnown: false,
    });
    expect(unknown.level).toBe("YELLOW");
    expect(unknown.reasons).toEqual([RISK_REASONS.unknownRecipient]);

    const both = evaluateTransferRisk({
      ...safeBase,
      amountSol: 0.4,
      recipientKnown: false,
    });
    expect(both.level).toBe("YELLOW");
    expect(both.reasons).toEqual([
      RISK_REASONS.unknownRecipient,
      RISK_REASONS.largeShare,
    ]);
  });

  it("returns RED when the transfer exceeds half the balance, even for a saved contact", () => {
    const verdict = evaluateTransferRisk({
      ...safeBase,
      amountSol: 0.85,
      recipientTransactionCount: 1,
    });

    expect(verdict.level).toBe("RED");
    expect(verdict.requiresOverride).toBe(true);
    expect(verdict.reasons).toEqual([RISK_REASONS.exceedsHalfBalance]);
    expect(verdict.spokenSummary.startsWith("High risk.")).toBe(true);
    expect(verdict.spokenSummary).toContain("override");
  });

  it("returns RED when simulation fails", () => {
    const verdict = evaluateTransferRisk({
      ...safeBase,
      simulationOk: false,
    });

    expect(verdict.level).toBe("RED");
    expect(verdict.requiresOverride).toBe(true);
    expect(verdict.reasons).toEqual([RISK_REASONS.simulationFailed]);
  });

  it("returns RED for a fresh recipient above 0.1 SOL", () => {
    const below = evaluateTransferRisk({
      ...safeBase,
      amountSol: 0.1,
      balanceSol: 10,
      recipientTransactionCount: 0,
    });
    expect(below.level).toBe("GREEN");

    const above = evaluateTransferRisk({
      ...safeBase,
      amountSol: 0.2,
      balanceSol: 10,
      recipientTransactionCount: 0,
    });
    expect(above.level).toBe("RED");
    expect(above.reasons).toEqual([RISK_REASONS.freshRecipient]);
  });

  it("lists both the size and unknown-recipient reasons for an 85 percent transfer to a new wallet", () => {
    const verdict = evaluateTransferRisk({
      amountSol: 0.85,
      balanceSol: 1,
      recipientKnown: false,
      recipientTransactionCount: 0,
      simulationOk: true,
    });

    expect(verdict.level).toBe("RED");
    expect(verdict.requiresOverride).toBe(true);
    expect(verdict.reasons).toEqual([
      RISK_REASONS.exceedsHalfBalance,
      RISK_REASONS.freshRecipient,
      RISK_REASONS.unknownRecipient,
    ]);
  });
});
