import { Suspense } from "react";
import { Check } from "lucide-react";
import { MatchDetails, type ChatMessage, type Slot } from "@/components/match-details";
import { PageHeader } from "@/components/page-header";
import {
  collaborationSteps,
  introCallSlots,
  labs,
  matches,
  messages,
  type Lab,
  type Match,
} from "@/lib/demo-data";
import { getRole } from "@/lib/role";

// The demo shows the company's view of Dr. Morgan's match on Meridian's challenge.
const match = matches.find((m) => m.id === "m1")!;
const lab = labs.find((l) => l.id === match.labId)!;
const shortName = `Dr. ${lab.lead.split(" ").at(-1)}`;

// Format on the server in New York time so the page reads the same everywhere.
const format = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", ...options }).format(
    new Date(iso),
  );

const chat: ChatMessage[] = messages
  .filter((m) => m.matchId === match.id)
  .map((m) => ({
    id: m.id,
    from: m.from,
    body: m.body,
    date: format(m.sentAt, { weekday: "short", month: "short", day: "numeric" }),
    time: format(m.sentAt, { hour: "numeric", minute: "2-digit" }),
  }));

const slots: Slot[] = introCallSlots.map((iso) => ({
  id: iso,
  day: format(iso, { weekday: "short", month: "short", day: "numeric" }),
  time: `${format(iso, { hour: "numeric", minute: "2-digit" })} ET`,
}));

export default function MatchesPage() {
  return (
    <>
      <PageHeader title="Match Details" subtitle="Review the researcher and start the conversation." />
      <main className="p-8">
        <Suspense>
          <RoleMatch />
        </Suspense>
      </main>
    </>
  );
}

// The role comes from a cookie, so this part renders per request.
async function RoleMatch() {
  if ((await getRole()) === "researcher") {
    return (
      <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
        The researcher&apos;s view of a match isn&apos;t built yet. Switch to the Company view to
        see Match Details.
      </div>
    );
  }

  return (
    <MatchDetails
      lab={lab}
      score={match.score}
      shortName={shortName}
      messages={chat}
      slots={slots}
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
      <p className="mt-1 text-sm text-zinc-500">
        How {shortName}&apos;s lab lines up with your challenge.
      </p>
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
