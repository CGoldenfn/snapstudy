"use client";

import { LoaderCircle } from "lucide-react";

export type GeneratePhase = "idle" | "reading" | "building";

const PHASE_LABEL: Record<Exclude<GeneratePhase, "idle">, string> = {
  reading: "Reading notes...",
  building: "Building your study set...",
};

interface GenerateButtonProps {
  label: string;
  phase: GeneratePhase;
  disabled?: boolean;
  onClick: () => void;
}

export default function GenerateButton({
  label,
  phase,
  disabled = false,
  onClick,
}: GenerateButtonProps) {
  const busy = phase !== "idle";

  return (
    <div>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || busy}
        aria-busy={busy}
        className={[
          "flex h-14 w-full items-center justify-center gap-2.5 rounded-2xl text-base font-semibold transition-[transform,background-color,opacity]",
          busy
            ? "bg-accent text-accent-ink"
            : "bg-accent text-accent-ink hover:bg-accent-hover active:scale-[0.99] disabled:bg-surface-2 disabled:text-faint disabled:active:scale-100",
        ].join(" ")}
      >
        {busy ? (
          <>
            <LoaderCircle aria-hidden className="spin size-5" />
            <span>{PHASE_LABEL[phase]}</span>
          </>
        ) : (
          label
        )}
      </button>

      {/* Two-step progress: reading the photos, then writing the set. */}
      <div
        aria-hidden
        className={`mt-2.5 grid grid-cols-2 gap-1.5 transition-opacity ${
          busy ? "opacity-100" : "opacity-0"
        }`}
      >
        <span className="h-1 rounded-full bg-accent" />
        <span
          className={`h-1 rounded-full transition-colors duration-500 ${
            phase === "building" ? "bg-accent" : "bg-line"
          }`}
        />
      </div>

      <p role="status" className="sr-only">
        {busy ? PHASE_LABEL[phase] : ""}
      </p>
    </div>
  );
}
