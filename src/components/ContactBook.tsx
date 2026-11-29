"use client";

import { useState, useSyncExternalStore } from "react";
import {
  SEED_CONTACTS,
  getContacts,
  resolveContactOrAddress,
  subscribeContacts,
  type ResolvedTarget,
} from "@/lib/contacts";

export function ContactBook() {
  const contacts = useSyncExternalStore(subscribeContacts, getContacts, () => SEED_CONTACTS);
  const [selected, setSelected] = useState<ResolvedTarget | null>(null);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium tracking-wide text-zinc-300">Contact Book</h2>
        <p className="text-xs text-zinc-500">Devnet aliases</p>
      </div>
      <ul className="flex flex-wrap gap-2">
        {contacts.map((contact) => {
          const active = selected?.alias === contact.alias;
          const burner = contact.trust === "burner";
          return (
            <li key={contact.alias}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => setSelected(resolveContactOrAddress(contact.alias))}
                className={`rounded-full border px-3 py-2 text-left transition ${
                  active
                    ? burner
                      ? "border-amber-400/70 bg-amber-400/10"
                      : "border-cyan-300/70 bg-cyan-300/10"
                    : "border-zinc-700 bg-zinc-900 hover:border-zinc-500"
                }`}
              >
                <span className="block text-sm font-medium text-zinc-100">{contact.alias}</span>
                <span
                  className={`block text-[10px] font-semibold tracking-[0.16em] uppercase ${
                    burner ? "text-amber-300" : "text-emerald-300"
                  }`}
                >
                  {burner ? "Burner" : "Trusted"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {selected ? (
        <p className="mt-3 break-all font-mono text-xs text-zinc-400">
          {selected.alias} · {selected.address}
        </p>
      ) : (
        <p className="mt-3 text-xs text-zinc-500">Select an alias to view its Devnet address.</p>
      )}
    </div>
  );
}
