"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { ArrowRight, CheckCircle2, Lock } from "lucide-react";
import { logEvent, submitChallenge } from "@/app/actions";
import { intakeOptions, type IntakeAnswers, type Lab } from "@/lib/demo-data";
import { AreaPicker, Counter, Field, inputClass, MAX_LENGTH } from "@/components/form";

type Props = {
  defaults: {
    problem: string;
    goal: string;
    researchAreas: string[];
    constraints: string;
  } & IntakeAnswers;
  areaOptions: string[];
  engagementOptions: string[];
  // Rendered under the Matching Labs card (server-rendered content).
  children?: ReactNode;
};

// The intake form in three steps (build plan #5), with the same questions and options as the
// team's intake form. Nothing is saved until the last step.
const steps = ["Problem", "Resources", "Scope"] as const;

export function SubmitChallenge({ defaults, areaOptions, engagementOptions, children }: Props) {
  const [form, setForm] = useState(defaults);
  const [step, setStep] = useState(0);
  // The labs the server notified, once the challenge is saved.
  const [notified, setNotified] = useState<Lab[] | null>(null);
  // True when the team reviews the challenge before labs see it (build plan #7).
  const [inReview, setInReview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Getting past step 1 counts as starting the intake, once per visit (metrics, build plan #8).
  const started = useRef(false);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm({ ...form, [key]: value });
  const toggle = (key: "blockers" | "resources", option: string) =>
    set(key, form[key].includes(option) ? form[key].filter((o) => o !== option) : [...form[key], option]);

  // What each step needs before moving on.
  const stepDone = [
    form.problem.trim() !== "" && form.goal.trim() !== "" && form.researchAreas.length > 0,
    form.confidentiality !== "",
    form.engagementType !== "" && form.duration !== "" && form.hours !== "",
  ];
  const last = step === steps.length - 1;
  const canSubmit = stepDone.every(Boolean) && !pending && !notified;

  const choice = (name: string, label: string, options: string[], value: string, onChange: (v: string) => void) => (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-zinc-900">
        {label} <span className="text-red-700">*</span>
      </legend>
      <div className="flex flex-col gap-1.5">
        {options.map((option) => (
          <label key={option} className="flex items-start gap-2 text-sm text-zinc-700">
            <input
              type="radio"
              name={name}
              checked={value === option}
              onChange={() => onChange(option)}
              className="mt-0.5 accent-brand"
            />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );

  const checks = (key: "blockers" | "resources", label: string, hint: string) => (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-zinc-900">{label}</legend>
      <p className="-mt-1 mb-2 text-xs text-zinc-500">{hint}</p>
      <div className="flex flex-col gap-1.5">
        {intakeOptions[key].map((option) => (
          <label key={option} className="flex items-start gap-2 text-sm text-zinc-700">
            <input
              type="checkbox"
              checked={form[key].includes(option)}
              onChange={() => toggle(key, option)}
              className="mt-0.5 accent-brand"
            />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <form
        className="rounded-xl border border-zinc-200 bg-white p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!last) {
            if (!stepDone[step]) return;
            if (step === 0 && !started.current) {
              started.current = true;
              void logEvent("intake_started");
            }
            setStep(step + 1);
            return;
          }
          if (!canSubmit) return;
          setError(null);
          startTransition(async () => {
            try {
              const { labs, review } = await submitChallenge(form);
              setInReview(review);
              setNotified(labs);
            } catch {
              setError("Couldn't submit your challenge. Please try again.");
            }
          });
        }}
      >
        <h2 className="text-lg font-semibold text-zinc-900">Problem Details</h2>
        <p className="mt-1 text-sm text-zinc-500">
          Describe a real problem your company is facing. You don&apos;t need to share anything confidential.
        </p>

        <ol aria-label="Intake steps" className="mt-5 flex gap-2">
          {steps.map((name, i) => (
            <li
              key={name}
              aria-current={i === step ? "step" : undefined}
              className={`flex flex-1 items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                i === step
                  ? "border-brand bg-brand-50 text-brand"
                  : i < step
                    ? "border-zinc-200 text-zinc-700"
                    : "border-zinc-200 text-zinc-400"
              }`}
            >
              <span>{i + 1}</span>
              {name}
            </li>
          ))}
        </ol>

        <div className="mt-6 flex flex-col gap-5">
          {step === 0 && (
            <>
              <Field label="Problem Statement" htmlFor="problem" required>
                <input
                  id="problem"
                  value={form.problem}
                  onChange={(e) => set("problem", e.target.value)}
                  maxLength={MAX_LENGTH}
                  required
                  className={inputClass}
                />
              </Field>

              <Field label="What would a successful outcome look like?" htmlFor="goal" required>
                <textarea
                  id="goal"
                  rows={3}
                  value={form.goal}
                  onChange={(e) => set("goal", e.target.value)}
                  maxLength={MAX_LENGTH}
                  required
                  className={inputClass}
                />
                <Counter value={form.goal} />
              </Field>

              <Field label="Why is this problem important to your company?" htmlFor="whyImportant">
                <textarea
                  id="whyImportant"
                  rows={2}
                  value={form.whyImportant}
                  onChange={(e) => set("whyImportant", e.target.value)}
                  maxLength={MAX_LENGTH}
                  className={inputClass}
                />
              </Field>

              <Field label="Research Areas" required>
                <AreaPicker
                  areas={form.researchAreas}
                  options={areaOptions}
                  onChange={(areas) => set("researchAreas", areas)}
                />
                <p className="mt-1.5 text-xs text-zinc-500">
                  The expertise you think would help. It decides who we match.
                </p>
              </Field>
            </>
          )}

          {step === 1 && (
            <>
              <Field label="What have you already tried?" htmlFor="tried">
                <textarea
                  id="tried"
                  rows={2}
                  value={form.tried}
                  onChange={(e) => set("tried", e.target.value)}
                  maxLength={MAX_LENGTH}
                  className={inputClass}
                />
              </Field>
              {checks("blockers", "What is preventing your team from solving it internally?", "Select all that apply.")}
              {checks("resources", "What could you provide to a researcher working on this?", "Select all that apply.")}
              <Field label="Anything you wouldn't share before a researcher is selected?" htmlFor="notShared">
                <input
                  id="notShared"
                  value={form.notShared}
                  onChange={(e) => set("notShared", e.target.value)}
                  maxLength={MAX_LENGTH}
                  className={inputClass}
                />
              </Field>
              {choice(
                "confidentiality",
                "Willingness to share sensitive information",
                intakeOptions.confidentiality,
                form.confidentiality,
                (v) => set("confidentiality", v),
              )}
            </>
          )}

          {step === 2 && (
            <>
              <Field label="Engagement Type" htmlFor="engagementType" required>
                <select
                  id="engagementType"
                  value={form.engagementType}
                  onChange={(e) => set("engagementType", e.target.value)}
                  className={inputClass}
                >
                  <option value="">Choose...</option>
                  {engagementOptions.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </Field>
              {choice(
                "duration",
                "How long would you expect this project to last?",
                intakeOptions.duration,
                form.duration,
                (v) => set("duration", v),
              )}
              {choice(
                "hours",
                "About how many hours per week would the researcher spend?",
                intakeOptions.hours,
                form.hours,
                (v) => set("hours", v),
              )}
              <Field label="Constraints" htmlFor="constraints">
                <textarea
                  id="constraints"
                  rows={3}
                  value={form.constraints}
                  onChange={(e) => set("constraints", e.target.value)}
                  maxLength={MAX_LENGTH}
                  className={inputClass}
                />
                <Counter value={form.constraints} />
              </Field>
              <div className="flex gap-3 rounded-lg bg-blue-50 p-4">
                <Lock className="mt-0.5 size-4 shrink-0 text-zinc-600" />
                <div className="text-sm">
                  <p className="font-medium text-zinc-900">No raw proprietary data shared at this stage.</p>
                  <p className="mt-1 text-zinc-600">
                    Labs see the problem statement and these answers. Detailed data comes later, with the lab you
                    choose.
                  </p>
                </div>
              </div>
            </>
          )}

          <div className="flex gap-3">
            {step > 0 && !notified && (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="rounded-lg border border-zinc-200 px-4 py-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Back
              </button>
            )}
            {last ? (
              <button
                type="submit"
                disabled={!canSubmit}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-brand px-4 py-3 text-sm font-semibold text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pending ? "Submitting..." : notified ? "Challenge Submitted" : "Submit Challenge"}
                {!pending && !notified && <ArrowRight className="size-4" />}
              </button>
            ) : (
              <button
                type="submit"
                disabled={!stepDone[step]}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-brand px-4 py-3 text-sm font-semibold text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next: {steps[step + 1]}
                <ArrowRight className="size-4" />
              </button>
            )}
          </div>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
        </div>
      </form>

      <div className="flex min-w-0 flex-col gap-6">
        {notified && <MatchingLabs labs={notified} selectedAreas={form.researchAreas} inReview={inReview} />}
        {children}
      </div>
    </div>
  );
}

function MatchingLabs({
  labs,
  selectedAreas,
  inReview,
}: {
  labs: Lab[] | null;
  selectedAreas: string[];
  inReview: boolean;
}) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-6">
      <div className="flex items-center gap-3">
        <h2 className="text-lg font-semibold text-zinc-900">Matching Labs</h2>
        {labs && (
          <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand">
            {labs.length} {inReview ? "suggested" : "notified"}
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
                {inReview ? (
                  <>
                    Our team is reviewing your challenge and will share it with the labs that fit best, usually within 1
                    business day.
                  </>
                ) : labs.length > 0 ? (
                  <>
                    We&apos;ve shared your challenge with{" "}
                    <span className="font-semibold text-zinc-900">
                      {labs.length} {labs.length === 1 ? "lab" : "labs"}
                    </span>{" "}
                    whose expertise fits. You&apos;ll be notified when a researcher expresses interest, usually within
                    2–3 business days.
                  </>
                ) : (
                  <>
                    No lab on the platform lists these research areas yet, so our team will find researchers for you by
                    hand. We&apos;ll email you within 2–3 business days.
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
              {inReview ? "Labs we suggest" : "Labs notified"}
            </p>
          )}
          <ul className="mt-2 flex flex-col gap-3">
            {labs.map((lab) => (
              <li key={lab.id} className="flex items-start gap-4 rounded-lg border border-zinc-200 p-3">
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
                  <span className={`size-1.5 rounded-full ${inReview ? "bg-amber-500" : "bg-blue-600"}`} />
                  {inReview ? "In review" : "Notified"}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
