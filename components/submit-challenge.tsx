"use client";

import { useState, useTransition, type ReactNode } from "react";
import { ArrowRight, CheckCircle2, Lock } from "lucide-react";
import { submitChallenge } from "@/app/actions";
import type { Lab } from "@/lib/demo-data";
import { AreaPicker, Counter, Field, inputClass, MAX_LENGTH } from "@/components/form";

type Props = {
  defaults: {
    problem: string;
    goal: string;
    researchAreas: string[];
    constraints: string;
  };
  areaOptions: string[];
  // Rendered under the Matching Labs card (server-rendered content).
  children?: ReactNode;
};

export function SubmitChallenge({ defaults, areaOptions, children }: Props) {
  const [problem, setProblem] = useState(defaults.problem);
  const [goal, setGoal] = useState(defaults.goal);
  const [areas, setAreas] = useState(defaults.researchAreas);
  const [constraints, setConstraints] = useState(defaults.constraints);
  // The labs the server notified, once the challenge is saved.
  const [notified, setNotified] = useState<Lab[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const canSubmit =
    problem.trim() !== "" && goal.trim() !== "" && areas.length > 0 && !pending && !notified;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <form
        className="rounded-xl border border-zinc-200 bg-white p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!canSubmit) return;
          setError(null);
          startTransition(async () => {
            try {
              const { labs } = await submitChallenge({ problem, goal, researchAreas: areas, constraints });
              setNotified(labs);
            } catch {
              setError("Couldn't submit your challenge. Please try again.");
            }
          });
        }}
      >
        <h2 className="text-lg font-semibold text-zinc-900">Problem Details</h2>
        <p className="mt-1 text-sm text-zinc-500">
          Provide a structured overview of your technical challenge. This will be shared with
          relevant researchers and labs.
        </p>

        <div className="mt-6 flex flex-col gap-5">
          <Field label="Problem Statement" htmlFor="problem" required>
            <input
              id="problem"
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              maxLength={MAX_LENGTH}
              required
              className={inputClass}
            />
          </Field>

          <Field label="Goal" htmlFor="goal" required>
            <textarea
              id="goal"
              rows={3}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              maxLength={MAX_LENGTH}
              required
              className={inputClass}
            />
            <Counter value={goal} />
          </Field>

          <Field label="Research Areas" required>
            <AreaPicker areas={areas} options={areaOptions} onChange={setAreas} />
            <p className="mt-1.5 text-xs text-zinc-500">Add relevant research areas to get better matches.</p>
          </Field>

          <Field label="Constraints" htmlFor="constraints">
            <textarea
              id="constraints"
              rows={4}
              value={constraints}
              onChange={(e) => setConstraints(e.target.value)}
              maxLength={MAX_LENGTH}
              className={inputClass}
            />
            <Counter value={constraints} />
          </Field>

          <div>
            <p className="mb-2 text-sm font-medium text-zinc-900">Data Sharing</p>
            <div className="flex gap-3 rounded-lg bg-blue-50 p-4">
              <Lock className="mt-0.5 size-4 shrink-0 text-zinc-600" />
              <div className="text-sm">
                <p className="font-medium text-zinc-900">No raw proprietary data shared at this stage.</p>
                <p className="mt-1 text-zinc-600">
                  Share a structured problem statement first. Detailed data can be discussed later
                  with selected researchers.
                </p>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={!canSubmit}
            className="flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-3 text-sm font-semibold text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "Submitting..." : notified ? "Challenge Submitted" : "Submit Challenge"}
            {!pending && !notified && <ArrowRight className="size-4" />}
          </button>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
        </div>
      </form>

      <div className="flex min-w-0 flex-col gap-6">
        {notified && <MatchingLabs labs={notified} selectedAreas={areas} />}
        {children}
      </div>
    </div>
  );
}

function MatchingLabs({ labs, selectedAreas }: { labs: Lab[] | null; selectedAreas: string[] }) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-6">
      <div className="flex items-center gap-3">
        <h2 className="text-lg font-semibold text-zinc-900">Matching Labs</h2>
        {labs && (
          <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand">
            {labs.length} notified
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-zinc-500">
        Researchers and labs we share your challenge with, based on your problem statement.
      </p>

      {!labs ? (
        <div className="mt-5 rounded-lg border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500">
          Submit your challenge to see which labs we share it with.
        </div>
      ) : (
        <>
          <div role="status" className="mt-5 flex gap-3 rounded-lg bg-emerald-50 p-4">
            <CheckCircle2 className="size-6 shrink-0 fill-emerald-600 text-white" />
            <div className="text-sm">
              <p className="font-semibold text-zinc-900">Challenge submitted</p>
              <p className="mt-1 text-zinc-600">
                {labs.length > 0 ? (
                  <>
                    We&apos;ve shared your challenge with{" "}
                    <span className="font-semibold text-zinc-900">
                      {labs.length} {labs.length === 1 ? "lab" : "labs"}
                    </span>{" "}
                    whose expertise fits. You&apos;ll be notified when a researcher expresses
                    interest, usually within 2–3 business days.
                  </>
                ) : (
                  <>
                    No lab on the platform lists these research areas yet, so our team will find
                    researchers for you by hand. We&apos;ll email you within 2–3 business days.
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-zinc-900">What happens next</span>
            {[
              "Labs review your challenge",
              "Interested researchers appear in Matches",
              "You start the conversation",
            ].map((step, i) => (
              <span key={step} className="flex items-center gap-2">
                {i > 0 && <ArrowRight className="size-3 text-zinc-400" />}
                <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-zinc-600">{step}</span>
              </span>
            ))}
          </div>

          {labs.length > 0 && (
            <p className="mt-6 text-xs font-medium uppercase tracking-wide text-zinc-400">
              Labs notified
            </p>
          )}
          <ul className="mt-2 flex flex-col gap-3">
            {labs.map((lab) => (
              <li
                key={lab.id}
                className="flex items-start gap-4 rounded-lg border border-zinc-200 p-3"
              >
                <span className="flex size-14 shrink-0 items-center justify-center rounded-md bg-brand-50 text-lg font-semibold text-brand">
                  {lab.name[0]}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-zinc-900">{lab.name}</p>
                  <p className="text-sm text-zinc-500">
                    {lab.lead} · {lab.leadTitle}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {lab.areas.map((area) => (
                      <span
                        key={area}
                        className={`rounded-full border px-2.5 py-0.5 text-xs ${
                          selectedAreas.includes(area)
                            ? "border-brand bg-brand-50 text-brand"
                            : "border-transparent bg-zinc-100 text-zinc-700"
                        }`}
                      >
                        {area}
                      </span>
                    ))}
                  </div>
                </div>
                <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700">
                  <span className="size-1.5 rounded-full bg-blue-600" />
                  Notified
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
