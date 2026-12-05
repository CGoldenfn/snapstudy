"use client";

import { ArrowRight, Check, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PracticeTest } from "@/lib/types";

interface PracticeTestViewProps {
  test: PracticeTest;
  /** False while another mode's tab is showing; pauses keyboard shortcuts. */
  active: boolean;
}

const LETTERS = ["A", "B", "C", "D", "E", "F"];

function verdict(correct: number, total: number): string {
  const ratio = total === 0 ? 0 : correct / total;
  if (ratio === 1) return "Perfect score. You know this.";
  if (ratio >= 0.8) return "Strong. Clean up the few you missed.";
  if (ratio >= 0.6) return "Getting there. The missed ones show what to review.";
  return "Good to find this out now. Retry the missed questions.";
}

export default function PracticeTestView({ test, active }: PracticeTestViewProps) {
  const { questions } = test;

  /** Question indexes in the current round (everything first, then only missed ones). */
  const [order, setOrder] = useState<number[]>(() => questions.map((_, i) => i));
  const [position, setPosition] = useState(0);
  /** Question index -> chosen option index, for the current round. */
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [finished, setFinished] = useState(false);
  const [round, setRound] = useState(1);

  const topRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  const questionIndex = order[position];
  const question = questions[questionIndex];
  const chosen = answers[questionIndex];
  const answered = chosen !== undefined;
  const isLast = position === order.length - 1;

  const isCorrect = (index: number) => answers[index] === questions[index].correctIndex;
  const correctCount = order.filter(isCorrect).length;
  const answeredCount = order.filter((index) => answers[index] !== undefined).length;
  const missed = order.filter((index) => answers[index] !== undefined && !isCorrect(index));

  const choose = useCallback(
    (optionIndex: number) => {
      if (finished || answers[questionIndex] !== undefined) return;
      if (optionIndex < 0 || optionIndex >= question.options.length) return;
      setAnswers((prev) => ({ ...prev, [questionIndex]: optionIndex }));
      // Bring the explanation and the Next button into view on small screens.
      requestAnimationFrame(() => {
        nextRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
    },
    [answers, finished, question, questionIndex],
  );

  const scrollToTop = () => {
    requestAnimationFrame(() => {
      topRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
  };

  const goNext = useCallback(() => {
    if (!answered) return;
    if (isLast) setFinished(true);
    else setPosition((p) => p + 1);
    scrollToTop();
  }, [answered, isLast]);

  function startRound(indexes: number[], nextRound: number) {
    setOrder(indexes);
    setAnswers({});
    setPosition(0);
    setFinished(false);
    setRound(nextRound);
    scrollToTop();
  }

  // Keyboard: 1–4 or A–D to answer, Enter or → for the next question.
  useEffect(() => {
    if (!active || finished) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();

      const byNumber = Number.parseInt(key, 10);
      if (byNumber >= 1 && byNumber <= 6) {
        choose(byNumber - 1);
        return;
      }
      const byLetter = "abcdef".indexOf(key);
      if (key.length === 1 && byLetter !== -1) {
        choose(byLetter);
        return;
      }
      if (key === "arrowright" || (key === "enter" && !(event.target instanceof HTMLButtonElement))) {
        goNext();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, finished, choose, goNext]);

  /* ---------- Final score ---------- */

  if (finished) {
    const total = order.length;
    const percent = Math.round((correctCount / total) * 100);

    return (
      <div ref={topRef} className="scroll-mt-32">
        <section className="rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="text-sm text-muted">
            {round === 1 ? "Final score" : "Retry score"}
          </p>
          <p className="mt-2 text-6xl font-semibold tabular-nums tracking-tight">
            {correctCount}
            <span className="text-faint"> / {total}</span>
          </p>
          <p className="mt-1 text-sm tabular-nums text-muted">{percent}% correct</p>
          <p className="mx-auto mt-4 max-w-[32ch] text-[0.9375rem]">{verdict(correctCount, total)}</p>

          <div className="mt-6 grid gap-2.5">
            {missed.length > 0 ? (
              <button
                type="button"
                onClick={() => startRound(missed, round + 1)}
                className="flex h-12 items-center justify-center gap-2 rounded-xl bg-accent font-semibold text-accent-ink hover:bg-accent-hover active:scale-[0.99]"
              >
                <RotateCcw aria-hidden className="size-4" />
                Retry Missed Questions ({missed.length})
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => startRound(questions.map((_, i) => i), 1)}
              className="h-12 rounded-xl border border-line-strong font-medium hover:bg-surface-2 active:scale-[0.99]"
            >
              Restart full test
            </button>
          </div>
        </section>

        {missed.length > 0 ? (
          <section className="mt-6">
            <h3 className="text-sm font-medium text-muted">Questions you missed</h3>
            <ul className="mt-2 space-y-2.5">
              {missed.map((index) => {
                const q = questions[index];
                return (
                  <li key={q.id} className="rounded-2xl border border-line bg-surface p-4">
                    <p className="font-medium">{q.question}</p>
                    <p className="mt-3 flex gap-2 text-sm text-bad">
                      <X aria-hidden className="mt-0.5 size-4 shrink-0" />
                      <span>
                        <span className="sr-only">Your answer: </span>
                        {q.options[answers[index]]}
                      </span>
                    </p>
                    <p className="mt-1.5 flex gap-2 text-sm text-good">
                      <Check aria-hidden className="mt-0.5 size-4 shrink-0" />
                      <span>
                        <span className="sr-only">Correct answer: </span>
                        {q.options[q.correctIndex]}
                      </span>
                    </p>
                    {q.explanation ? (
                      <p className="mt-3 border-t border-line pt-3 text-sm text-muted">
                        {q.explanation}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </div>
    );
  }

  /* ---------- Question ---------- */

  return (
    <div ref={topRef} className="scroll-mt-32">
      {/* Score tracker */}
      <div className="flex items-baseline justify-between text-sm tabular-nums">
        <p className="text-muted">
          {round > 1 ? "Retry: question" : "Question"}{" "}
          <span className="font-medium text-fg">{position + 1}</span> of {order.length}
        </p>
        <p className="text-muted" aria-live="polite">
          Score{" "}
          <span className="font-medium text-fg">
            {correctCount}/{answeredCount}
          </span>
        </p>
      </div>
      <div aria-hidden className="mt-2.5 flex gap-1">
        {order.map((index, i) => (
          <span
            key={index}
            className={`h-1 flex-1 rounded-full ${
              answers[index] === undefined
                ? i === position
                  ? "bg-fg"
                  : "bg-line"
                : isCorrect(index)
                  ? "bg-good"
                  : "bg-bad"
            }`}
          />
        ))}
      </div>

      <h3 className="mt-6 text-lg font-semibold leading-snug">{question.question}</h3>

      <div role="group" aria-label="Answer choices" className="mt-4 space-y-2.5">
        {question.options.map((option, optionIndex) => {
          const isAnswer = optionIndex === question.correctIndex;
          const isChosen = optionIndex === chosen;

          let tone = "border-line bg-surface hover:border-line-strong active:scale-[0.99]";
          let badge = "border-line-strong text-muted";
          if (answered) {
            if (isAnswer) {
              tone = "border-good-line bg-good-soft";
              badge = "border-transparent bg-good text-bg";
            } else if (isChosen) {
              tone = "border-bad-line bg-bad-soft";
              badge = "border-transparent bg-bad text-bg";
            } else {
              tone = "border-line bg-surface opacity-55";
            }
          }

          return (
            <button
              key={optionIndex}
              type="button"
              disabled={answered}
              onClick={() => choose(optionIndex)}
              className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-[transform,border-color,background-color,opacity] disabled:cursor-default ${tone}`}
            >
              <span
                className={`mt-px flex size-7 shrink-0 items-center justify-center rounded-lg border text-sm font-semibold ${badge}`}
              >
                {answered && isAnswer ? (
                  <Check aria-hidden className="size-4" />
                ) : answered && isChosen ? (
                  <X aria-hidden className="size-4" />
                ) : (
                  LETTERS[optionIndex]
                )}
              </span>
              <span className="min-w-0 flex-1 pt-0.5 text-[0.9375rem] leading-snug">
                {option}
                {answered && isAnswer ? <span className="sr-only"> (correct answer)</span> : null}
                {answered && isChosen && !isAnswer ? (
                  <span className="sr-only"> (your answer, incorrect)</span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      {answered ? (
        <div className="reveal mt-4" role="status">
          <div
            className={`rounded-2xl border p-4 ${
              chosen === question.correctIndex
                ? "border-good-line bg-good-soft"
                : "border-bad-line bg-bad-soft"
            }`}
          >
            <p
              className={`text-sm font-semibold ${
                chosen === question.correctIndex ? "text-good" : "text-bad"
              }`}
            >
              {chosen === question.correctIndex ? "Correct" : "Not quite"}
            </p>
            {question.explanation ? (
              <p className="mt-1 text-[0.9375rem] leading-relaxed">{question.explanation}</p>
            ) : null}
          </div>

          <button
            ref={nextRef}
            type="button"
            onClick={goNext}
            className="mt-3 flex h-12 w-full scroll-mb-6 items-center justify-center gap-2 rounded-xl bg-fg font-semibold text-bg active:scale-[0.99]"
          >
            {isLast ? "See your score" : "Next question"}
            <ArrowRight aria-hidden className="size-4" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
