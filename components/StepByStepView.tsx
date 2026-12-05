import type { StepByStep } from "@/lib/types";

interface StepByStepViewProps {
  walkthrough: StepByStep;
}

export default function StepByStepView({ walkthrough }: StepByStepViewProps) {
  const { overview, steps } = walkthrough;

  return (
    <div>
      {overview ? (
        <p className="text-[0.9375rem] leading-relaxed text-muted">{overview}</p>
      ) : null}

      <ol className={overview ? "mt-6" : ""}>
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          return (
            <li key={step.stepNumber} className="relative flex gap-3.5 pb-4 last:pb-0">
              {/* The rail that joins one step to the next. */}
              {!isLast ? (
                <span
                  aria-hidden
                  className="absolute bottom-0 left-[1.0625rem] top-10 w-px bg-line-strong"
                />
              ) : null}

              <span
                aria-hidden
                className="relative flex size-[2.125rem] shrink-0 items-center justify-center rounded-full bg-fg text-sm font-semibold tabular-nums text-bg"
              >
                {step.stepNumber}
              </span>

              <div className="min-w-0 flex-1 rounded-2xl border border-line bg-surface p-4">
                <h3 className="font-semibold leading-snug">
                  <span className="sr-only">Step {step.stepNumber}: </span>
                  {step.title}
                </h3>
                <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted">
                  {step.explanation}
                </p>
                {step.takeaway ? (
                  <p className="mt-3 rounded-xl bg-accent-soft px-3.5 py-2.5 text-[0.9375rem] leading-relaxed">
                    <span className="font-semibold text-accent-text">Takeaway </span>
                    {step.takeaway}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
