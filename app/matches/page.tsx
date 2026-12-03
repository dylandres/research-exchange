import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, FileText, FlaskConical, MessageSquare } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { getCompanyMatches, getLabConversations, type MatchSummary } from "@/lib/data";
import type { MatchStatus } from "@/lib/demo-data";
import { matchLabel } from "@/lib/pipeline";
import { getRole } from "@/lib/role";
import { PageSkeleton } from "@/components/skeleton";

const statusColors: Record<MatchStatus, string> = {
  suggested: "bg-amber-50 text-amber-700",
  notified: "bg-zinc-100 text-zinc-600",
  interested: "bg-emerald-50 text-emerald-700",
  intro_scheduled: "bg-sky-50 text-sky-700",
  scoping: "bg-violet-50 text-violet-700",
  project: "bg-emerald-50 text-emerald-700",
  completed: "bg-emerald-50 text-emerald-700",
  closed: "bg-zinc-100 text-zinc-500",
};

export default function MatchesPage() {
  return (
    <>
      <PageHeader
        byRole={{
          company: { title: "My Challenges" },
          researcher: { title: "Conversations" },
        }}
      />
      <main className="p-4 md:p-8">
        <Suspense fallback={<PageSkeleton label="Loading matches" />}>
          <MatchList />
        </Suspense>
      </main>
    </>
  );
}

// The role comes from a cookie and the matches from the database, so this renders per request.
async function MatchList() {
  if ((await getRole()) === "researcher") return <ConversationList />;

  const matches = await getCompanyMatches();
  if (matches.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
        No challenges yet.{" "}
        <Link href="/challenges/new" className="font-medium text-brand hover:underline">
          Submit a challenge
        </Link>{" "}
        to get matched with labs.
      </div>
    );
  }

  // Group by challenge, keeping the query's order.
  const groups = new Map<string, MatchSummary[]>();
  for (const match of matches) {
    groups.set(match.challengeTitle, [...(groups.get(match.challengeTitle) ?? []), match]);
  }

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      {[...groups].map(([title, group]) => (
        <section key={title} className="rounded-xl border border-zinc-200 bg-white">
          {/* Labeled so it reads as the company's challenge, with its matched labs below. */}
          <div className="flex items-start gap-4 border-b border-zinc-100 px-6 py-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-zinc-900">
              <FileText className="size-5 text-white" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand">Your challenge</p>
              <h2 className="font-semibold text-zinc-900">{title}</h2>
            </div>
          </div>
          <p className="bg-zinc-50 px-6 py-2 text-xs font-medium uppercase tracking-wide text-zinc-500">
            Matched labs · {group.length}
          </p>
          <ul className="divide-y divide-zinc-100">
            {group.map((match) => {
              return (
                <li key={match.id}>
                  <Link href={`/matches/${match.id}`} className="flex items-center gap-4 px-6 py-4 hover:bg-zinc-50">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50">
                      <FlaskConical className="size-5 text-brand" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-zinc-900">{match.labName}</p>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                          {match.score}% match
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[match.status]}`}>
                          {matchLabel("company", match.status, match.callStatus, match.needsAnswer, match.ndaToSign, match.todo)}
                        </span>
                      </div>
                      <p className="text-sm text-zinc-500">{match.labLead}</p>
                      {match.lastMessage ? (
                        <p className="mt-1 truncate text-sm text-zinc-600">{match.lastMessage}</p>
                      ) : null}
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-zinc-400" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

async function ConversationList() {
  const conversations = await getLabConversations();
  if (conversations.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
        No conversations yet. Say yes to a challenge on{" "}
        <Link href="/challenges" className="font-medium text-brand hover:underline">
          New Matches
        </Link>{" "}
        to start one.
      </div>
    );
  }

  return (
    <section className="max-w-4xl rounded-xl border border-zinc-200 bg-white">
      <p className="rounded-t-xl border-b border-zinc-100 bg-zinc-50 px-6 py-2 text-xs font-medium uppercase tracking-wide text-zinc-500">
        Challenges you said yes to · {conversations.length}
      </p>
      <ul className="divide-y divide-zinc-100">
        {conversations.map((c) => (
          <li key={c.id}>
            <Link href={`/matches/${c.id}`} className="flex items-center gap-4 px-6 py-4 hover:bg-zinc-50">
              <span
                className={`flex size-10 shrink-0 items-center justify-center rounded-lg font-semibold text-white ${c.companyColor}`}
              >
                {c.companyInitial}
              </span>
              <div className="min-w-0 flex-1">
                {/* Labeled so the title reads as the company's challenge this conversation is about. */}
                <p className="text-xs font-semibold uppercase tracking-wide text-brand">
                  Challenge from {c.companyName}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-zinc-900">{c.challengeTitle}</p>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[c.status]}`}>
                    {matchLabel("researcher", c.status, c.callStatus, c.needsAnswer, c.ndaToSign, c.todo)}
                  </span>
                </div>
                <p className="text-sm text-zinc-500">Conversation with {c.contact}</p>
                {c.lastMessage ? (
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-zinc-600">
                    <MessageSquare className="size-3.5 shrink-0 text-zinc-400" />
                    <span className="truncate">{c.lastMessage}</span>
                  </p>
                ) : null}
              </div>
              <ChevronRight className="size-4 shrink-0 text-zinc-400" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
