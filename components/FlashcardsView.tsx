"use client";

import { Check, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type TouchEvent } from "react";
import type { FlashcardSet } from "@/lib/types";

interface FlashcardsViewProps {
  set: FlashcardSet;
  /** False while another mode's tab is showing; pauses keyboard shortcuts. */
  active: boolean;
}

type Status = "learning" | "known";
type Filter = "all" | Status;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "learning", label: "Still Learning" },
  { value: "known", label: "Got It" },
];

const SWIPE_DISTANCE = 48;

export default function FlashcardsView({ set, active }: FlashcardsViewProps) {
  const { cards } = set;

  const [statuses, setStatuses] = useState<Record<number, Status>>({});
  const [filter, setFilter] = useState<Filter>("all");
  const [position, setPosition] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  const deck = cards
    .map((_, index) => index)
    .filter((index) => filter === "all" || statuses[index] === filter);
  const current = Math.min(position, Math.max(deck.length - 1, 0));
  const cardIndex = deck[current];
  const card = cardIndex === undefined ? undefined : cards[cardIndex];

  const counts: Record<Filter, number> = {
    all: cards.length,
    learning: cards.filter((_, i) => statuses[i] === "learning").length,
    known: cards.filter((_, i) => statuses[i] === "known").length,
  };

  const move = useCallback(
    (delta: number) => {
      if (deck.length === 0) return;
      setPosition(Math.min(Math.max(current + delta, 0), deck.length - 1));
      setFlipped(false);
    },
    [current, deck.length],
  );

  const flip = useCallback(() => {
    if (deck.length > 0) setFlipped((f) => !f);
  }, [deck.length]);

  const mark = useCallback(
    (status: Status) => {
      if (cardIndex === undefined) return;
      setStatuses((prev) => ({ ...prev, [cardIndex]: status }));
      setFlipped(false);
      // If the card stays in this filter, step forward. If it just left the
      // filter, the next card slides into the same position on its own.
      const staysInDeck = filter === "all" || filter === status;
      if (staysInDeck) setPosition(Math.min(current + 1, deck.length - 1));
      else setPosition(current);
    },
    [cardIndex, current, deck.length, filter],
  );

  function changeFilter(next: Filter) {
    setFilter(next);
    setPosition(0);
    setFlipped(false);
  }

  function resetProgress() {
    setStatuses({});
    changeFilter("all");
  }

  // Keyboard: ← → to move, Space/Enter to flip, 1 = Still Learning, 2 = Got It.
  useEffect(() => {
    if (!active) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const onButton = event.target instanceof HTMLButtonElement;

      switch (event.key) {
        case "ArrowLeft":
          event.preventDefault();
          move(-1);
          break;
        case "ArrowRight":
          event.preventDefault();
          move(1);
          break;
        case " ":
        case "Enter":
          // A focused button already handles Space/Enter itself.
          if (onButton) return;
          event.preventDefault();
          flip();
          break;
        case "ArrowUp":
        case "ArrowDown":
          event.preventDefault();
          flip();
          break;
        case "1":
          mark("learning");
          break;
        case "2":
          mark("known");
          break;
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, move, flip, mark]);

  function onTouchStart(event: TouchEvent) {
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
    swiped.current = false;
  }

  function onTouchEnd(event: TouchEvent) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) >= SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.5) {
      swiped.current = true; // swallow the click that follows the swipe
      move(dx < 0 ? 1 : -1);
    }
  }

  const status = cardIndex === undefined ? undefined : statuses[cardIndex];

  return (
    <div>
      {/* Filter */}
      <div role="radiogroup" aria-label="Filter cards" className="flex gap-1.5">
        {FILTERS.map(({ value, label }) => {
          const selected = filter === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => changeFilter(value)}
              className={`flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors ${
                selected
                  ? "border-line-strong bg-surface-2 text-fg"
                  : "border-transparent text-muted hover:text-fg"
              }`}
            >
              {label}
              <span className="tabular-nums text-faint">{counts[value]}</span>
            </button>
          );
        })}
      </div>

      {card ? (
        <>
          {/* Card */}
          <div
            className="flip-scene mt-4 h-[min(50dvh,23rem)] min-h-60"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            {/* A div rather than a <button>: Safari is unreliable about 3D
                transforms on button elements. Space/Enter are handled by the
                keyboard listener above. Remounted per card so a new card
                always starts on its front. */}
            <div
              key={cardIndex}
              role="button"
              tabIndex={0}
              onClick={() => {
                if (swiped.current) {
                  swiped.current = false;
                  return;
                }
                flip();
              }}
              aria-label={flipped ? "Showing answer. Flip to question." : "Showing question. Flip to answer."}
              className={`flip-card cursor-pointer select-none rounded-3xl ${flipped ? "is-flipped" : ""}`}
            >
              <span
                aria-hidden={flipped}
                className="flip-face flex flex-col rounded-3xl border border-line bg-surface p-6"
              >
                <span className="flex items-center justify-between gap-3 text-sm text-muted">
                  <span className="truncate">{card.tag ?? "Question"}</span>
                  {status ? (
                    <span
                      className={`shrink-0 font-medium ${
                        status === "known" ? "text-good" : "text-accent-text"
                      }`}
                    >
                      {status === "known" ? "Got It" : "Still Learning"}
                    </span>
                  ) : null}
                </span>
                <span className="flex min-h-0 flex-1 items-center overflow-y-auto py-4">
                  <span className="m-auto text-center text-xl font-semibold leading-snug">
                    {card.front}
                  </span>
                </span>
                <span className="text-center text-sm text-faint">Tap to flip</span>
              </span>

              <span
                aria-hidden={!flipped}
                className="flip-face flip-face-back flex flex-col rounded-3xl border border-line-strong bg-surface-2 p-6"
              >
                <span className="text-sm text-muted">Answer</span>
                <span className="flex min-h-0 flex-1 items-center overflow-y-auto py-4">
                  <span className="m-auto text-center text-lg leading-relaxed">{card.back}</span>
                </span>
                <span className="text-center text-sm text-faint">Tap to flip back</span>
              </span>
            </div>
          </div>

          {/* Navigation + progress */}
          <div className="mt-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => move(-1)}
              disabled={current === 0}
              aria-label="Previous card"
              className="flex size-11 items-center justify-center rounded-full border border-line bg-surface hover:border-line-strong disabled:opacity-35"
            >
              <ChevronLeft aria-hidden className="size-5" />
            </button>
            <p className="text-sm font-medium tabular-nums" aria-live="polite">
              {current + 1} / {deck.length}
            </p>
            <button
              type="button"
              onClick={() => move(1)}
              disabled={current >= deck.length - 1}
              aria-label="Next card"
              className="flex size-11 items-center justify-center rounded-full border border-line bg-surface hover:border-line-strong disabled:opacity-35"
            >
              <ChevronRight aria-hidden className="size-5" />
            </button>
          </div>

          {/* Self-grading */}
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => mark("learning")}
              className={`flex h-12 items-center justify-center gap-2 rounded-xl border font-medium active:scale-[0.99] ${
                status === "learning"
                  ? "border-accent bg-accent-soft text-accent-text"
                  : "border-line-strong hover:bg-surface-2"
              }`}
            >
              <RotateCcw aria-hidden className="size-4" />
              Still Learning
            </button>
            <button
              type="button"
              onClick={() => mark("known")}
              className={`flex h-12 items-center justify-center gap-2 rounded-xl border font-medium active:scale-[0.99] ${
                status === "known"
                  ? "border-good-line bg-good-soft text-good"
                  : "border-line-strong hover:bg-surface-2"
              }`}
            >
              <Check aria-hidden className="size-4" />
              Got It
            </button>
          </div>

          <p className="mt-4 hidden text-center text-sm text-faint pointer-fine:block">
            Arrow keys to move, Space to flip, 1 for Still Learning, 2 for Got It
          </p>
        </>
      ) : (
        <div className="mt-4 rounded-3xl border border-dashed border-line-strong p-8 text-center">
          <p className="font-medium">
            {filter === "known" ? "No cards marked Got It yet" : "No cards marked Still Learning"}
          </p>
          <p className="mx-auto mt-1 max-w-[30ch] text-sm text-muted">
            Mark cards as you go and they show up here.
          </p>
          <button
            type="button"
            onClick={() => changeFilter("all")}
            className="mt-5 h-11 rounded-xl border border-line-strong px-4 font-medium hover:bg-surface-2"
          >
            Show all cards
          </button>
        </div>
      )}

      {counts.learning + counts.known > 0 ? (
        <div className="mt-6 flex items-center justify-between border-t border-line pt-4 text-sm">
          <p className="tabular-nums text-muted">
            {counts.known} of {cards.length} marked Got It
          </p>
          <button type="button" onClick={resetProgress} className="text-faint hover:text-fg">
            Reset progress
          </button>
        </div>
      ) : null}
    </div>
  );
}
