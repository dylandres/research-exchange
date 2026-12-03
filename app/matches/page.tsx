import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, FlaskConical } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { getCompanyMatches, getLabConversations, type MatchSummary } from "@/lib/data";
import type { MatchStatus } from "@/lib/demo-data";
import { statusLabels } from "@/lib/pipeline";
import { getRole } from "@/lib/role";

const statusColors: Record<MatchStatus, string> = {
  notified: "bg-zinc-100 text-zinc-600",
  interested: "bg-emerald-50 text-emerald-700",
  intro_scheduled: "bg-sky-50 text-sky-700",
};

export default function MatchesPage() {
  return (
    <>
      <PageHeader
        byRole={{
          company: { title: "My Challenges", subtitle: "The labs matched to each challenge." },
          researcher: { title: "Conversations", subtitle: "Challenges you said yes to." },
        }}
      />
      <main className="p-8">
        <Suspense fallback={<p className="text-sm text-zinc-500">Loading matches...</p>}>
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
          <h2 className="border-b border-zinc-100 px-6 py-4 font-semibold text-zinc-900">{title}</h2>
          <ul className="divide-y divide-zinc-100">
            {group.map((match) => {
              return (
                <li key={match.id}>
                  <Link
                    href={`/matches/${match.id}`}
                    className="flex items-center gap-4 px-6 py-4 hover:bg-zinc-50"
                  >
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
                          {statusLabels.company[match.status]}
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
    <ul className="flex max-w-4xl flex-col divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
      {conversations.map((c) => (
        <li key={c.id}>
          <Link href={`/matches/${c.id}`} className="flex items-center gap-4 px-6 py-4 hover:bg-zinc-50">
            <span
              className={`flex size-10 shrink-0 items-center justify-center rounded-lg font-semibold text-white ${c.companyColor}`}
            >
              {c.companyInitial}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium text-zinc-900">{c.challengeTitle}</p>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[c.status]}`}>
                  {statusLabels.researcher[c.status]}
                </span>
              </div>
              <p className="text-sm text-zinc-500">
                {c.companyName} · {c.contact}
              </p>
              {c.lastMessage ? <p className="mt-1 truncate text-sm text-zinc-600">{c.lastMessage}</p> : null}
            </div>
            <ChevronRight className="size-4 shrink-0 text-zinc-400" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
