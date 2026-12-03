import { Suspense } from "react";
import { Check } from "lucide-react";
import { MatchDetails, type ChatMessage, type Slot } from "@/components/match-details";
import { PageHeader } from "@/components/page-header";
import { getFeaturedMatch, getIntroCallSlots, getLab, getLatestInvite, getMessages } from "@/lib/data";
import { collaborationSteps, type Lab, type Match } from "@/lib/demo-data";
import { formatDay, formatTime } from "@/lib/format";
import { getRole } from "@/lib/role";

const toSlot = (iso: string): Slot => ({ id: iso, day: formatDay(iso), time: `${formatTime(iso)} ET` });

export default function MatchesPage() {
  return (
    <>
      <PageHeader title="Match Details" subtitle="Review the researcher and start the conversation." />
      <main className="p-8">
        <Suspense fallback={<p className="text-sm text-zinc-500">Loading match...</p>}>
          <RoleMatch />
        </Suspense>
      </main>
    </>
  );
}

// The role comes from a cookie and the match from the database, so this renders per request.
async function RoleMatch() {
  if ((await getRole()) === "researcher") {
    return (
      <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
        The researcher&apos;s view of a match isn&apos;t built yet. Switch to the Company view to
        see Match Details.
      </div>
    );
  }

  // The most recent match a lab said yes to on the demo company's challenges.
  const match = await getFeaturedMatch();
  if (!match) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
        No matches yet. Submit a challenge to get matched with labs.
      </div>
    );
  }

  const [lab, messages, slots, invite] = await Promise.all([
    getLab(match.labId),
    getMessages(match.id),
    getIntroCallSlots(),
    getLatestInvite(match.id),
  ]);
  const shortName = `Dr. ${lab.lead.split(" ").at(-1)}`;

  // Show a date line above the first message of each day.
  const chat: ChatMessage[] = messages.map((m, i) => {
    const day = formatDay(m.sentAt);
    return {
      id: m.id,
      from: m.from,
      body: m.body,
      date: i === 0 || formatDay(messages[i - 1].sentAt) !== day ? day : undefined,
      time: formatTime(m.sentAt),
    };
  });

  return (
    <MatchDetails
      key={match.id}
      matchId={match.id}
      lab={lab}
      score={match.score}
      shortName={shortName}
      messages={chat}
      slots={slots.map(toSlot)}
      invite={invite ? toSlot(invite) : null}
      steps={collaborationSteps}
    >
      <WhyMatched lab={lab} match={match} shortName={shortName} />
    </MatchDetails>
  );
}

function WhyMatched({ lab, match, shortName }: { lab: Lab; match: Match; shortName: string }) {
  const rows = [
    {
      label: "Shared research areas",
      value: (
        <div className="flex flex-wrap gap-1.5">
          {match.sharedAreas.map((area) => (
            <span key={area} className="rounded-full border border-brand bg-brand-50 px-2.5 py-0.5 text-xs text-brand">
              {area}
            </span>
          ))}
        </div>
      ),
    },
    {
      label: "Relevant work",
      value: (
        <ul className="flex flex-col gap-1">
          {lab.relevantWork.map((work) => (
            <li key={work} className="flex gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />
              {work}
            </li>
          ))}
        </ul>
      ),
    },
    { label: "Capacity", value: lab.capacity },
    { label: "Engagement types", value: lab.engagementTypes.join(", ") },
    { label: "Data handling", value: lab.dataHandling },
  ];

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-6">
      <h2 className="text-lg font-semibold text-zinc-900">Why this is a strong match</h2>
      <p className="mt-1 text-sm text-zinc-500">How {shortName}&apos;s lab lines up with your challenge.</p>
      <dl className="mt-2 divide-y divide-zinc-100 text-sm">
        {rows.map((row) => (
          <div key={row.label} className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
            <dt className="text-zinc-500">{row.label}</dt>
            <dd className="text-zinc-800">{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
