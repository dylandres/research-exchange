"use client";

import { useOptimistic, useState, useTransition, type ReactNode } from "react";
import { ArrowRight, Check, Clock, Lock, Search, Send } from "lucide-react";
import { expressInterest } from "@/app/actions";
import type { Challenge, Company, Match } from "@/lib/demo-data";
import { AreaPicker, Counter, Field, inputClass, MAX_LENGTH } from "@/components/form";

export type Recommendation = { match: Match; challenge: Challenge; company: Company };

type Props = {
  defaults: {
    focus: string;
    areas: string[];
    capacity: string;
    engagementTypes: string[];
  };
  areaOptions: string[];
  engagementOptions: string[];
  recommendations: Recommendation[];
  // Rendered under the Recommended Challenges card (server-rendered content).
  children?: ReactNode;
};

export function BrowseChallenges({
  defaults,
  areaOptions,
  engagementOptions,
  recommendations,
  children,
}: Props) {
  const [focus, setFocus] = useState(defaults.focus);
  const [areas, setAreas] = useState(defaults.areas);
  const [capacity, setCapacity] = useState(defaults.capacity);
  const [engagement, setEngagement] = useState(defaults.engagementTypes);
  // Engagement types only filter the list when "Find Matching Challenges" is clicked.
  const [appliedEngagement, setAppliedEngagement] = useState(defaults.engagementTypes);
  // Saved interest comes from the server; a click shows right away while it saves.
  const [interested, addInterested] = useOptimistic(
    recommendations.filter((r) => r.match.status !== "notified").map((r) => r.match.id),
    (ids: string[], id: string) => [...ids, id],
  );
  const [, startTransition] = useTransition();

  const canSubmit = focus.trim() !== "" && areas.length > 0;
  const shown = recommendations.filter((r) =>
    appliedEngagement.includes(r.challenge.engagementType),
  );

  const toggleEngagement = (type: string) =>
    setEngagement(
      engagement.includes(type) ? engagement.filter((t) => t !== type) : [...engagement, type],
    );

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <form
        className="rounded-xl border border-zinc-200 bg-white p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) setAppliedEngagement(engagement);
        }}
      >
        <h2 className="text-lg font-semibold text-zinc-900">Your Expertise</h2>
        <p className="mt-1 text-sm text-zinc-500">
          Describe what your lab works on and how you like to collaborate. Companies see this
          summary when you express interest.
        </p>

        <div className="mt-6 flex flex-col gap-5">
          <Field label="Research Focus" htmlFor="focus" required>
            <textarea
              id="focus"
              rows={3}
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
              maxLength={MAX_LENGTH}
              required
              className={inputClass}
            />
            <Counter value={focus} />
          </Field>

          <Field label="Research Areas" required>
            <AreaPicker areas={areas} options={areaOptions} onChange={setAreas} />
            <p className="mt-1.5 text-xs text-zinc-500">
              Add the areas your lab publishes in to get better matches.
            </p>
          </Field>

          <Field label="Lab Capacity" htmlFor="capacity">
            <input
              id="capacity"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              maxLength={MAX_LENGTH}
              className={inputClass}
            />
            <p className="mt-1.5 text-xs text-zinc-500">Who could work on a project, and when.</p>
          </Field>

          <div>
            <p className="mb-2 text-sm font-medium text-zinc-900">Engagement Types</p>
            <div className="flex flex-wrap gap-2">
              {engagementOptions.map((type) => {
                const on = engagement.includes(type);
                return (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleEngagement(type)}
                    className={`rounded-full border px-3 py-1 text-sm ${
                      on
                        ? "border-brand bg-brand-50 text-brand"
                        : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-medium text-zinc-900">Publication &amp; IP</p>
            <div className="flex gap-3 rounded-lg bg-blue-50 p-4">
              <Lock className="mt-0.5 size-4 shrink-0 text-zinc-600" />
              <div className="text-sm">
                <p className="font-medium text-zinc-900">
                  Publication rights are agreed before any data access.
                </p>
                <p className="mt-1 text-zinc-600">
                  Companies see your expertise summary first. Publication timelines and IP terms
                  are set during scoping, before you receive any data.
                </p>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={!canSubmit}
            className="flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-3 text-sm font-semibold text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Search className="size-4" />
            Find Matching Challenges
            <ArrowRight className="size-4" />
          </button>
        </div>
      </form>

      <div className="flex min-w-0 flex-col gap-6">
        <section className="rounded-xl border border-zinc-200 bg-white p-6">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-semibold text-zinc-900">Recommended Challenges</h2>
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand">
              {shown.length} {shown.length === 1 ? "challenge" : "challenges"}
            </span>
            {/* There's no full challenge list yet, so this isn't a link. */}
            <span
              title="Not built yet"
              className="ml-auto inline-flex cursor-not-allowed items-center gap-1 text-sm font-medium text-brand/60"
            >
              View all challenges
              <ArrowRight className="size-4" />
            </span>
          </div>
          <p className="mt-1 text-sm text-zinc-500">
            Industry problems that fit your lab&apos;s expertise and capacity.
          </p>

          {shown.length === 0 ? (
            <div className="mt-5 rounded-lg border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500">
              No challenges match these engagement types. Select more types and search again.
            </div>
          ) : (
            <ul className="mt-5 flex flex-col gap-3">
              {shown.map((r) => (
                <ChallengeCard
                  key={r.match.id}
                  recommendation={r}
                  selectedAreas={areas}
                  interested={interested.includes(r.match.id)}
                  onInterest={() =>
                    startTransition(async () => {
                      addInterested(r.match.id);
                      await expressInterest(r.match.id);
                    })
                  }
                />
              ))}
            </ul>
          )}
        </section>
        {children}
      </div>
    </div>
  );
}

function ChallengeCard({
  recommendation: { match, challenge, company },
  selectedAreas,
  interested,
  onInterest,
}: {
  recommendation: Recommendation;
  selectedAreas: string[];
  interested: boolean;
  onInterest: () => void;
}) {
  return (
    <li className="flex flex-col gap-4 rounded-lg border border-zinc-200 p-4 sm:flex-row">
      <span
        className={`flex size-12 shrink-0 items-center justify-center rounded-md text-lg font-semibold text-white ${company.color}`}
      >
        {company.initial}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-3">
          <p className="flex-1 font-medium text-zinc-900">{challenge.title}</p>
          <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
            {match.score}% match
          </span>
        </div>
        <p className="mt-0.5 text-sm text-zinc-500">
          <span className="font-medium text-zinc-700">{company.name}</span> · {company.contact},{" "}
          {company.team} · {challenge.engagementType}
        </p>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
          {challenge.details.map((detail, i) => (
            <li key={detail} className="flex items-center gap-1">
              {i === 0 ? (
                <Clock className="size-3.5" />
              ) : (
                <span className="size-1 rounded-full bg-zinc-400" />
              )}
              {detail}
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {challenge.tags.map((tag) => (
            <span
              key={tag}
              className={`rounded-full border px-2.5 py-0.5 text-xs text-brand ${
                selectedAreas.includes(tag)
                  ? "border-brand bg-brand-50"
                  : "border-transparent bg-brand-50"
              }`}
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-3 border-zinc-200 sm:w-44 sm:border-l sm:pl-4">
        <div>
          <p className="text-xs font-medium text-zinc-900">Why matched</p>
          <p className="mt-1 text-xs text-zinc-600">{match.whyMatched}</p>
        </div>
        {interested ? (
          <span
            role="status"
            className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700"
          >
            <Check className="size-3.5" />
            Interest sent
          </span>
        ) : (
          <button
            type="button"
            onClick={onInterest}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-brand px-3 py-1.5 text-xs font-medium text-brand hover:bg-brand-50"
          >
            <Send className="size-3.5" />
            Express Interest
          </button>
        )}
      </div>
    </li>
  );
}
