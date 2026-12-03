"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { ArrowRight, Check, Clock, Send } from "lucide-react";
import { expressInterest } from "@/app/actions";
import type { Challenge, Company, Match } from "@/lib/demo-data";

export type Recommendation = { match: Match; challenge: Challenge; company: Company };

type Props = {
  labId: string;
  labAreas: string[];
  // Challenges matched to the lab that it hasn't answered yet, best match first.
  recommendations: Recommendation[];
  // Rendered under the list (server-rendered content).
  children?: ReactNode;
};

export function BrowseChallenges({ labId, labAreas, recommendations, children }: Props) {
  // Challenges the lab says yes to leave this list (they become conversations), so keep
  // them on screen this visit with a link to the conversation.
  const [sent, setSent] = useState<Recommendation[]>([]);
  const [, startTransition] = useTransition();
  const [filter, setFilter] = useState<string | null>(null);

  const all = [...recommendations, ...sent.filter((s) => !recommendations.some((r) => r.match.id === s.match.id))].sort(
    (a, b) => b.match.score - a.match.score,
  );
  const types = [...new Set(all.map((r) => r.challenge.engagementType))].sort();
  const shown = filter ? all.filter((r) => r.challenge.engagementType === filter) : all;
  const unanswered = recommendations.filter((r) => !sent.some((s) => s.match.id === r.match.id)).length;

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-xl border border-zinc-200 bg-white p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold text-zinc-900">Waiting for your answer</h2>
          <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand">
            {unanswered} {unanswered === 1 ? "challenge" : "challenges"}
          </span>
        </div>
        <p className="mt-1 text-sm text-zinc-500">
          We matched these companies&apos; challenges to your lab&apos;s research areas ({labAreas.join(", ")}).{" "}
          <Link href={`/labs/${labId}`} className="font-medium text-brand hover:underline">
            Edit your lab profile
          </Link>{" "}
          to change what you&apos;re matched to. Saying yes opens a conversation with the company.
        </p>

        {types.length > 1 && (
          <div role="group" aria-label="Engagement type" className="mt-4 flex flex-wrap gap-2">
            {[null, ...types].map((type) => (
              <button
                key={type ?? "all"}
                type="button"
                aria-pressed={filter === type}
                onClick={() => setFilter(type)}
                className={`rounded-full border px-3 py-1 text-sm ${
                  filter === type
                    ? "border-brand bg-brand-50 text-brand"
                    : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                {type ?? "All"}
              </button>
            ))}
          </div>
        )}

        {shown.length === 0 ? (
          <div className="mt-5 rounded-lg border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500">
            No new challenges right now. We&apos;ll match you when a company&apos;s challenge fits your lab.
          </div>
        ) : (
          <ul className="mt-5 flex flex-col gap-3">
            {shown.map((r) => (
              <ChallengeCard
                key={r.match.id}
                recommendation={r}
                labAreas={labAreas}
                sent={sent.some((s) => s.match.id === r.match.id)}
                onInterest={() => {
                  setSent((list) => [...list, r]);
                  startTransition(() => expressInterest(r.match.id));
                }}
              />
            ))}
          </ul>
        )}
      </section>
      {children}
    </div>
  );
}

function ChallengeCard({
  recommendation: { match, challenge, company },
  labAreas,
  sent,
  onInterest,
}: {
  recommendation: Recommendation;
  labAreas: string[];
  sent: boolean;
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
          <Link
            href={`/companies/${company.id}`}
            title="View company profile"
            className="font-medium text-zinc-700 underline decoration-zinc-300 underline-offset-2 hover:text-brand hover:decoration-brand"
          >
            {company.name}
          </Link>{" "}
          · {company.contact}, {company.team} · {challenge.engagementType}
        </p>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
          {challenge.details.map((detail, i) => (
            <li key={detail} className="flex items-center gap-1">
              {i === 0 ? <Clock className="size-3.5" /> : <span className="size-1 rounded-full bg-zinc-400" />}
              {detail}
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {challenge.tags.map((tag) => (
            <span
              key={tag}
              className={`rounded-full border px-2.5 py-0.5 text-xs ${
                labAreas.includes(tag)
                  ? "border-brand bg-brand-50 text-brand"
                  : "border-transparent bg-zinc-100 text-zinc-700"
              }`}
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-3 border-zinc-200 sm:w-48 sm:border-l sm:pl-4">
        <div>
          <p className="text-xs font-medium text-zinc-900">Why matched</p>
          <p className="mt-1 text-xs text-zinc-600">{match.whyMatched}</p>
        </div>
        {sent ? (
          <div className="flex flex-col gap-2">
            <span
              role="status"
              className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700"
            >
              <Check className="size-3.5" />
              Interest sent
            </span>
            <Link
              href={`/matches/${match.id}`}
              className="flex items-center justify-center gap-1 text-xs font-medium text-brand hover:underline"
            >
              Open conversation
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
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
