"use client";

import { BookOpenText, Layers, ListChecks, ListOrdered, LoaderCircle } from "lucide-react";
import { useEffect, useRef, type ComponentType, type SVGProps } from "react";
import { MODES, MODE_LABEL, type Mode } from "@/lib/types";

const MODE_ICON: Record<Mode, ComponentType<SVGProps<SVGSVGElement>>> = {
  practice_test: ListChecks,
  study_guide: BookOpenText,
  flashcards: Layers,
  step_by_step: ListOrdered,
};

interface ModeSelectorProps {
  value: Mode;
  onChange: (mode: Mode) => void;
  /** "grid" is the roomy picker on the capture screen; "row" is the compact tab bar above results. */
  variant?: "grid" | "row";
  /** Modes that already have a generated set (shown with a dot in the tab bar). */
  ready?: Partial<Record<Mode, boolean>>;
  /** Mode that is being generated right now. */
  pending?: Mode | null;
  disabled?: boolean;
  label: string;
}

export default function ModeSelector({
  value,
  onChange,
  variant = "grid",
  ready,
  pending,
  disabled = false,
  label,
}: ModeSelectorProps) {
  const isRow = variant === "row";
  const container = useRef<HTMLDivElement>(null);

  // The tab bar scrolls sideways on phones: keep the selected tab centered and fully visible.
  useEffect(() => {
    if (!isRow) return;
    const row = container.current;
    const selected = row?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!row || !selected) return;
    const left = selected.offsetLeft - (row.clientWidth - selected.offsetWidth) / 2;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollTo({ left, behavior: reduceMotion ? "auto" : "smooth" });
  }, [isRow, value]);

  return (
    <div
      ref={container}
      role="radiogroup"
      aria-label={label}
      className={
        isRow
          ? "no-scrollbar relative -mx-4 flex gap-1.5 overflow-x-auto px-4"
          : "grid grid-cols-2 gap-1.5 rounded-2xl border border-line bg-surface p-1.5 sm:grid-cols-4"
      }
    >
      {MODES.map((mode) => {
        const Icon = MODE_ICON[mode];
        const selected = mode === value;
        const isPending = pending === mode;
        const isReady = Boolean(ready?.[mode]);

        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(mode)}
            className={[
              "flex shrink-0 items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-colors",
              isRow ? "h-10 rounded-full border px-3.5" : "h-11 rounded-xl px-2",
              selected
                ? isRow
                  ? "border-fg bg-fg text-bg"
                  : "bg-fg text-bg"
                : isRow
                  ? "border-line bg-surface text-muted hover:text-fg"
                  : "text-muted hover:bg-surface-2 hover:text-fg",
              disabled ? "opacity-50" : "",
            ].join(" ")}
          >
            {isPending ? (
              <LoaderCircle aria-hidden className="spin size-4" />
            ) : (
              <Icon aria-hidden className="size-4" />
            )}
            <span>{MODE_LABEL[mode]}</span>
            {isRow && isReady && !isPending ? (
              <span
                aria-label="ready"
                className={`size-1.5 rounded-full ${selected ? "bg-bg" : "bg-accent"}`}
              />
            ) : null}
          </button>
        );
      })}
      {/* Trailing space so the last tab doesn't sit flush against the screen edge when scrolled. */}
      {isRow ? <span aria-hidden className="w-2.5 shrink-0" /> : null}
    </div>
  );
}
