"use client";

import { Mic } from "lucide-react";
import { useState } from "react";
import { LOG_PREFIX, logEvent } from "@/lib/logger";

export function VoiceStage() {
  const [armed, setArmed] = useState(false);

  return (
    <div className="flex flex-col items-center justify-center px-4 py-10 text-center sm:py-16">
      <button
        type="button"
        aria-pressed={armed}
        onClick={() => {
          setArmed(true);
          logEvent("info", LOG_PREFIX.voice, "voice_engine_deferred", {
            increment: 3,
          });
        }}
        className="group relative flex h-44 w-44 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
      >
        <span className="vox-orb-ring absolute inset-0 rounded-full border border-cyan-300/30" />
        <span className="vox-orb-ring vox-orb-ring-delay absolute inset-4 rounded-full border border-cyan-200/20" />
        <span className="relative flex h-28 w-28 items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ecfeff,#67e8f9_36%,#0e7490_72%,#082f49)] shadow-[0_0_40px_rgba(34,211,238,0.28)]">
          <Mic className="h-8 w-8 text-zinc-950" aria-hidden />
        </span>
      </button>
      <p className="mt-8 text-lg font-medium text-zinc-100">Voice Engine ready in Increment 3</p>
      <p className="mt-2 max-w-md text-sm leading-6 text-zinc-400">
        {armed
          ? "The spoken co-pilot is not connected yet. This orb is the stage it will use."
          : "Tap the orb. Live speech, simulation, and the spoken safety verdict come later."}
      </p>
    </div>
  );
}
