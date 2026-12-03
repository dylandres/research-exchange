import { Check } from "lucide-react";
import { pipelineSteps } from "@/lib/pipeline";

type Step = { title: string; description: string };

// The shared path from match to project, as an explainer card.
export function CollaborationSteps({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-6">
      <h2 className="text-lg font-semibold text-zinc-900">{title}</h2>
      <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>
      <StepList steps={pipelineSteps} className="mt-6" />
    </section>
  );
}

// Numbered steps. With `current`, earlier steps show as done and that step is highlighted;
// without it, they're all shown the same (an explainer). `compact` keeps every step on one
// row and only shows descriptions that aren't empty.
export function StepList({
  steps,
  current,
  compact = false,
  className = "",
}: {
  steps: Step[];
  current?: number;
  compact?: boolean;
  className?: string;
}) {
  return (
    <ol
      aria-label="Progress"
      className={`grid ${compact ? "grid-cols-5 gap-1.5 sm:gap-4" : "grid-cols-2 gap-6 sm:grid-cols-5 sm:gap-4"} ${className}`}
    >
      {steps.map((step, i) => {
        const done = current !== undefined && i < current;
        const now = current === i;
        return (
          <li key={step.title} aria-current={now ? "step" : undefined}>
            <div className="flex items-center gap-2">
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${
                  now
                    ? "bg-brand ring-4 ring-brand-50"
                    : done
                      ? "bg-emerald-600"
                      : current === undefined
                        ? "bg-brand/80"
                        : "bg-zinc-300"
                }`}
              >
                {done ? <Check className="size-4" aria-label="Done" /> : i + 1}
              </span>
              <span className={`h-0.5 flex-1 ${done ? "bg-emerald-600/60" : "bg-zinc-200"}`} />
            </div>
            <p
              className={`${compact ? "mt-2" : "mt-3"} text-sm font-medium ${compact ? "max-sm:text-[11px] max-sm:leading-tight" : ""} ${now || current === undefined ? "text-zinc-900" : done ? "text-zinc-700" : "text-zinc-500"}`}
            >
              {step.title}
            </p>
            {step.description && <p className="mt-1 text-xs text-zinc-500">{step.description}</p>}
          </li>
        );
      })}
    </ol>
  );
}
