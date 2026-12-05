"use client";

import { Check, ChevronDown, Copy, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { StudyGuide } from "@/lib/types";

interface StudyGuideViewProps {
  guide: StudyGuide;
}

/** Plain-text version of the guide for pasting into Notes, Docs, or a message. */
function toPlainText(guide: StudyGuide): string {
  const lines: string[] = [guide.title, ""];

  if (guide.tldr.length > 0) {
    lines.push("TL;DR");
    guide.tldr.forEach((item) => lines.push(`- ${item}`));
    lines.push("");
  }
  if (guide.keyConcepts.length > 0) {
    lines.push("KEY CONCEPTS", "");
    guide.keyConcepts.forEach((concept) => {
      lines.push(concept.heading, concept.summary);
      if (concept.example) lines.push(`Example: ${concept.example}`);
      lines.push("");
    });
  }
  if (guide.formulasOrRules.length > 0) {
    lines.push("FORMULAS AND RULES");
    guide.formulasOrRules.forEach((item) => lines.push(`- ${item}`));
    lines.push("");
  }
  if (guide.commonMistakes.length > 0) {
    lines.push("COMMON MISTAKES");
    guide.commonMistakes.forEach((item) => lines.push(`- ${item}`));
    lines.push("");
  }
  return lines.join("\n").trim();
}

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fall through to the legacy path.
  }
  // Fallback for http:// on a local network, where the Clipboard API is unavailable.
  try {
    const area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, value.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

type CopyState = "idle" | "copied" | "failed";

export default function StudyGuideView({ guide }: StudyGuideViewProps) {
  const [open, setOpen] = useState<Set<number>>(() => new Set([0]));
  const [copyState, setCopyState] = useState<CopyState>("idle");

  useEffect(() => {
    if (copyState === "idle") return;
    const timer = window.setTimeout(() => setCopyState("idle"), 2200);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  const allOpen = open.size === guide.keyConcepts.length;

  function toggle(index: number) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  async function handleCopy() {
    const ok = await copyText(toPlainText(guide));
    setCopyState(ok ? "copied" : "failed");
  }

  return (
    <div className="space-y-7">
      <button
        type="button"
        onClick={handleCopy}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface font-medium hover:bg-surface-2 active:scale-[0.99]"
      >
        {copyState === "copied" ? (
          <Check aria-hidden className="size-4 text-good" />
        ) : (
          <Copy aria-hidden className="size-4" />
        )}
        <span aria-live="polite">
          {copyState === "copied"
            ? "Notes copied"
            : copyState === "failed"
              ? "Couldn't copy. Select the text instead."
              : "Copy Notes"}
        </span>
      </button>

      {guide.tldr.length > 0 ? (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <h3 className="text-sm font-medium text-accent-text">TL;DR</h3>
          <ul className="mt-3 space-y-2.5">
            {guide.tldr.map((item, index) => (
              <li key={index} className="flex gap-3 text-[0.9375rem] leading-relaxed">
                <span aria-hidden className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-accent" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {guide.keyConcepts.length > 0 ? (
        <section>
          <div className="flex items-baseline justify-between">
            <h3 className="text-sm font-medium text-muted">Key concepts</h3>
            <button
              type="button"
              onClick={() =>
                setOpen(allOpen ? new Set() : new Set(guide.keyConcepts.map((_, i) => i)))
              }
              className="-mr-2 rounded-md px-2 py-1 text-sm text-faint hover:text-fg"
            >
              {allOpen ? "Collapse all" : "Expand all"}
            </button>
          </div>

          <div className="mt-2 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {guide.keyConcepts.map((concept, index) => {
              const isOpen = open.has(index);
              const panelId = `concept-${index}`;
              return (
                <div key={index}>
                  <button
                    type="button"
                    onClick={() => toggle(index)}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left font-medium hover:bg-surface-2"
                  >
                    <span>{concept.heading}</span>
                    <ChevronDown
                      aria-hidden
                      className={`size-4 shrink-0 text-muted transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen ? (
                    <div id={panelId} className="px-4 pb-4">
                      <p className="text-[0.9375rem] leading-relaxed text-muted">
                        {concept.summary}
                      </p>
                      {concept.example ? (
                        <div className="mt-3 rounded-xl bg-surface-2 p-3.5">
                          <p className="text-sm font-medium">Example</p>
                          <p className="mt-1 text-[0.9375rem] leading-relaxed">
                            {concept.example}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {guide.formulasOrRules.length > 0 ? (
        <section>
          <h3 className="text-sm font-medium text-muted">Formulas and rules</h3>
          <ul className="mt-2 divide-y divide-line rounded-2xl border border-line bg-surface">
            {guide.formulasOrRules.map((item, index) => (
              <li key={index} className="px-4 py-3 text-[0.9375rem] font-medium leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {guide.commonMistakes.length > 0 ? (
        <section>
          <h3 className="text-sm font-medium text-muted">Common mistakes</h3>
          <ul className="mt-2 space-y-2">
            {guide.commonMistakes.map((item, index) => (
              <li
                key={index}
                className="flex gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-[0.9375rem] leading-relaxed"
              >
                <X aria-hidden className="mt-1 size-4 shrink-0 text-bad" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
