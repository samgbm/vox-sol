import { PublicKey } from "@solana/web3.js";
import { z } from "zod";

const STORAGE_KEY = "voxsol.contacts";

export class ContactResolutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContactResolutionError";
  }
}

export function isSolanaAddress(value: string): boolean {
  try {
    return new PublicKey(value).toBase58() === value;
  } catch {
    return false;
  }
}

const solanaAddressSchema = z
  .string()
  .trim()
  .refine(isSolanaAddress, "Invalid Solana address");

export const contactSchema = z.object({
  alias: z.string().trim().min(1).max(64),
  address: solanaAddressSchema,
  trust: z.enum(["trusted", "burner"]),
  aliases: z.array(z.string().trim().min(1).max(64)).default([]),
});

export const contactsSchema = z.array(contactSchema).min(1);

export type Contact = z.infer<typeof contactSchema>;
export type ContactTrust = Contact["trust"];

const SEED_INPUT = [
  {
    alias: "Alex",
    address: "B5p8cprUA9jWGeqxyhpHjeEPzuLLvpRi9wnBHJq5giKw",
    trust: "trusted",
    aliases: [],
  },
  {
    alias: "Maria",
    address: "DdaFfwhe9799ERabJ2DFCieCuXgSCSZT1YzKrXkgd7rn",
    trust: "trusted",
    aliases: [],
  },
  {
    alias: "Suspicious_Burner",
    address: "2uRzMudxBbpTxEHoXobyWJEJnrCPL7ZKmd7zxoVs7i56",
    trust: "burner",
    aliases: ["Unknown_Wallet"],
  },
] as const;

export const SEED_CONTACTS: Contact[] = contactsSchema.parse(SEED_INPUT);
const SEED_RAW = JSON.stringify(SEED_CONTACTS);

export interface ResolvedTarget {
  alias: string | null;
  address: string;
  trust: ContactTrust | "unknown";
}

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

let storedSnapshotRaw: string | null = null;
let storedSnapshot: Contact[] = SEED_CONTACTS;

function readStoredContacts(): Contact[] | null {
  const store = storage();
  if (!store) return null;
  const raw = store.getItem(STORAGE_KEY);
  if (!raw || raw === SEED_RAW) return null;
  if (raw === storedSnapshotRaw) return storedSnapshot;
  try {
    const parsed = contactsSchema.safeParse(JSON.parse(raw));
    storedSnapshotRaw = raw;
    storedSnapshot = parsed.success ? parsed.data : SEED_CONTACTS;
    return storedSnapshot;
  } catch {
    storedSnapshotRaw = raw;
    storedSnapshot = SEED_CONTACTS;
    return storedSnapshot;
  }
}

export function getContacts(): Contact[] {
  return readStoredContacts() ?? SEED_CONTACTS;
}

export function seedContacts(): Contact[] {
  const store = storage();
  const raw = store?.getItem(STORAGE_KEY) ?? null;
  if (raw && raw !== SEED_RAW) return readStoredContacts() ?? SEED_CONTACTS;
  if (raw !== SEED_RAW) store?.setItem(STORAGE_KEY, SEED_RAW);
  return SEED_CONTACTS;
}

export function subscribeContacts(onChange: () => void): () => void {
  seedContacts();
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

const querySchema = z.string().trim().min(1, "Contact or address is required");

export function resolveContactOrAddress(
  input: string,
  contactBook: readonly Contact[] = getContacts(),
): ResolvedTarget {
  const parsed = querySchema.safeParse(input);
  if (!parsed.success) {
    throw new ContactResolutionError(
      parsed.error.issues[0]?.message ?? "Contact or address is required",
    );
  }

  const query = parsed.data;
  const lowered = query.toLowerCase();
  const byAlias = contactBook.find(
    (contact) =>
      contact.alias.toLowerCase() === lowered ||
      contact.aliases.some((alias) => alias.toLowerCase() === lowered),
  );
  if (byAlias) {
    return {
      alias: byAlias.alias,
      address: byAlias.address,
      trust: byAlias.trust,
    };
  }

  if (!isSolanaAddress(query)) {
    throw new ContactResolutionError("Invalid Solana address");
  }

  const address = new PublicKey(query).toBase58();
  const byAddress = contactBook.find((contact) => contact.address === address);
  if (byAddress) {
    return {
      alias: byAddress.alias,
      address: byAddress.address,
      trust: byAddress.trust,
    };
  }

  return { alias: null, address, trust: "unknown" };
}
