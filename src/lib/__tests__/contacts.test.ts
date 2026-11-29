import { PublicKey } from "@solana/web3.js";
import { describe, expect, it } from "vitest";
import {
  ContactResolutionError,
  SEED_CONTACTS,
  resolveContactOrAddress,
} from "../contacts";

const RAW_ADDRESS = "11111111111111111111111111111111";

describe("resolveContactOrAddress", () => {
  it("seeds Alex, Maria, and a flagged burner", () => {
    expect(SEED_CONTACTS.map((contact) => contact.alias)).toEqual([
      "Alex",
      "Maria",
      "Suspicious_Burner",
    ]);
    expect(SEED_CONTACTS[2]?.aliases).toContain("Unknown_Wallet");
    expect(SEED_CONTACTS[2]?.trust).toBe("burner");
    for (const contact of SEED_CONTACTS) {
      expect(new PublicKey(contact.address).toBase58()).toBe(contact.address);
      expect(PublicKey.isOnCurve(contact.address)).toBe(true);
    }
  });

  it("resolves aliases without caring about case", () => {
    const alex = SEED_CONTACTS[0];
    const maria = SEED_CONTACTS[1];
    const burner = SEED_CONTACTS[2];
    expect(alex && maria && burner).toBeTruthy();
    if (!alex || !maria || !burner) return;

    expect(resolveContactOrAddress("alex")).toEqual({
      alias: "Alex",
      address: alex.address,
      trust: "trusted",
    });
    expect(resolveContactOrAddress("  MARIA ")).toEqual({
      alias: "Maria",
      address: maria.address,
      trust: "trusted",
    });
    expect(resolveContactOrAddress("suspicious_burner")).toEqual({
      alias: "Suspicious_Burner",
      address: burner.address,
      trust: "burner",
    });
    expect(resolveContactOrAddress("UNKNOWN_WALLET")).toEqual({
      alias: "Suspicious_Burner",
      address: burner.address,
      trust: "burner",
    });
  });

  it("resolves a raw address and rejects invalid input", () => {
    expect(resolveContactOrAddress(RAW_ADDRESS)).toEqual({
      alias: null,
      address: RAW_ADDRESS,
      trust: "unknown",
    });
    expect(resolveContactOrAddress(SEED_CONTACTS[0]?.address ?? "")).toMatchObject({
      alias: "Alex",
      trust: "trusted",
    });

    expect(() => resolveContactOrAddress("not-a-wallet")).toThrow(ContactResolutionError);
    expect(() => resolveContactOrAddress("")).toThrow(ContactResolutionError);
    expect(() => resolveContactOrAddress("   ")).toThrow(ContactResolutionError);
    expect(() => resolveContactOrAddress("123")).toThrow(/Invalid Solana address/);
  });
});
