"use client";

import { useState, useTransition } from "react";
import { Send } from "lucide-react";
import { adminSignIn, adminSignOut, sendToLabs, setReview } from "@/app/actions";
import { inputClass } from "@/components/form";
import type { ReviewItem } from "@/lib/data";

export function AdminSignIn() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="flex max-w-sm flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-6"
      action={(formData) =>
        startTransition(async () => {
          const result = await adminSignIn(formData);
          setError(result.error ?? null);
        })
      }
    >
      <h2 className="text-lg font-semibold text-zinc-900">Team sign-in</h2>
      <label htmlFor="passcode" className="text-sm font-medium text-zinc-900">
        Passcode
      </label>
      <input id="passcode" name="passcode" type="password" required className={inputClass} />
      <button
        disabled={pending}
        className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand/90 disabled:opacity-50"
      >
        Sign In
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </form>
  );
}

export function SignOutButton() {
  return (
    <button
      onClick={() => adminSignOut()}
      className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100"
    >
      Sign Out
    </button>
  );
}

export function ReviewToggle({ on }: { on: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label="Review new challenges"
      disabled={pending}
      onClick={() => startTransition(() => setReview(!on))}
      className={`relative h-6 w-11 rounded-full transition-colors disabled:opacity-50 ${on ? "bg-brand" : "bg-zinc-300"}`}
    >
      <span
        className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? "left-5.5" : "left-0.5"}`}
      />
    </button>
  );
}

// One challenge in review: tick the labs, edit each note, send.
export function ReviewCard({ item }: { item: ReviewItem }) {
  const { challenge, company } = item;
  const [picked, setPicked] = useState(
    () => new Map(item.labs.filter((l) => l.suggested).map((l) => [l.lab.id, l.whyMatched])),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const ready = picked.size > 0 && [...picked.values()].every((note) => note.trim() !== "");
  const suggestedCount = item.labs.filter((l) => l.suggested).length;

  return (
    <section
      aria-label={challenge.title}
      className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-6"
    >
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">{company.name} · Challenge</p>
        <h3 className="mt-1 font-semibold text-zinc-900">{challenge.title}</h3>
        <p className="mt-1 text-sm text-zinc-600">{challenge.goal.join(" · ")}</p>
        <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
          {[challenge.engagementType, ...challenge.researchAreas, ...challenge.details].map((chip) => (
            <span key={chip} className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-zinc-700">
              {chip}
            </span>
          ))}
        </div>
        {challenge.intake?.confidentiality && (
          <p className="mt-2 text-xs text-zinc-500">Sharing: {challenge.intake.confidentiality}</p>
        )}
      </div>

      {suggestedCount === 0 && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          No lab shares these research areas. Find researchers by hand: pick a lab below and say why it fits.
        </p>
      )}

      <ul className="flex flex-col gap-2">
        {item.labs.map(({ lab, suggested, score, sharedAreas }) => {
          const on = picked.has(lab.id);
          return (
            <li key={lab.id} className="rounded-lg border border-zinc-200 p-3">
              <label className="flex items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => {
                    const next = new Map(picked);
                    if (on) next.delete(lab.id);
                    else
                      next.set(lab.id, sharedAreas.length ? `Shares your work in ${sharedAreas.join(" and ")}.` : "");
                    setPicked(next);
                  }}
                  className="accent-brand"
                />
                <span className="font-medium text-zinc-900">{lab.name}</span>
                <span className="text-zinc-500">{lab.lead}</span>
                <span className="ml-auto text-xs text-zinc-500">
                  {suggested ? `Suggested · ${score}%` : sharedAreas.length ? `${score}%` : "No shared areas"}
                </span>
              </label>
              {on && (
                <div className="mt-2 pl-7">
                  <label htmlFor={`why-${challenge.id}-${lab.id}`} className="text-xs font-medium text-zinc-700">
                    Why matched ({lab.name})
                  </label>
                  <input
                    id={`why-${challenge.id}-${lab.id}`}
                    value={picked.get(lab.id)}
                    onChange={(e) => setPicked(new Map(picked).set(lab.id, e.target.value))}
                    maxLength={500}
                    className={`${inputClass} mt-1`}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex items-center gap-3">
        <button
          disabled={!ready || pending}
          onClick={() => {
            setError(null);
            startTransition(async () => {
              try {
                await sendToLabs(
                  challenge.id,
                  [...picked].map(([labId, whyMatched]) => ({ labId, whyMatched })),
                );
              } catch {
                setError("Couldn't send it. Please try again.");
              }
            });
          }}
          className="flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="size-4" />
          {pending ? "Sending..." : `Send to ${picked.size} ${picked.size === 1 ? "lab" : "labs"}`}
        </button>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
