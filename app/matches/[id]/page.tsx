import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, FlaskConical } from "lucide-react";
import { MatchDetails, type ChatMessage, type Invite, type Slot } from "@/components/match-details";
import { PageHeader } from "@/components/page-header";
import {
  getChallenge,
  getCompanyMatch,
  getIntroCallCalendar,
  getIntroCallSlots,
  getLab,
  getLabMatch,
  getCallOutcomes,
  getClosure,
  getCompany,
  getLatestInvite,
  getNdaState,
  getProject,
  getScope,
  getMessages,
} from "@/lib/data";
import type { Challenge, Company, Lab, Match, Message } from "@/lib/demo-data";
import { formatDay, formatTime } from "@/lib/format";
import { ndaSigned } from "@/lib/nda";
import { CALL_MINUTES } from "@/lib/pipeline";
import { NdaCard } from "@/components/nda-card";
import { ScopeCard } from "@/components/scope-card";
import { ProjectCard } from "@/components/project-card";
import { draftFrom, type ScopeVersion } from "@/lib/scope";
import type { DataDetails } from "@/lib/nda";
import { getIdentity, getRole } from "@/lib/role";
import { PageSkeleton } from "@/components/skeleton";

const toSlot = (iso: string): Slot => ({ id: iso, day: formatDay(iso), time: `${formatTime(iso)} ET` });
const toInvite = (invite: Awaited<ReturnType<typeof getLatestInvite>>): Invite | null =>
  invite ? { ...toSlot(invite.startsAt), inviteId: invite.id, status: invite.status } : null;
// The booked intro call is over, so both sides can say how it went (build plan #16 part A).
const callEnded = (invite: Awaited<ReturnType<typeof getLatestInvite>>) =>
  invite?.status === "accepted" && new Date(invite.startsAt).getTime() + CALL_MINUTES * 60_000 <= Date.now();
const initials = (name: string) =>
  name
    .replace(/^(Dr\.|Prof\.)\s+/, "")
    .split(" ")
    .map((w) => w[0])
    .join("");
// "Dr. Alex Morgan" -> "Dr. Morgan", "Prof. Sarah Kim" -> "Prof. Kim", "Dylan Andres" -> "Dylan".
const shortName = (name: string) => {
  const words = name.split(" ");
  return /^(Dr\.|Prof\.)$/.test(words[0]) ? `${words[0]} ${words.at(-1)}` : words[0];
};

// Dec 4, for the demo recording: every chat message shows this fixed date and time instead of
// when it was really sent. Delete these two lines (and use formatDay/formatTime) to undo.
const CHAT_DAY = "Thu, Dec 3";
const CHAT_TIME = "11:04 PM";

// Show a date line above the first message.
const toChat = (messages: Message[]): ChatMessage[] =>
  messages.map((m, i) => ({
    id: m.id,
    from: m.from,
    body: m.body,
    date: i === 0 ? CHAT_DAY : undefined,
    time: CHAT_TIME,
  }));

export default function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <PageHeader
        byRole={{
          company: { title: "Match Details" },
          researcher: { title: "Conversation" },
        }}
      />
      <main className="p-4 md:p-8">
        <Suspense fallback={<PageSkeleton label="Loading match" layout="split" />}>
          <RoleMatch params={params} />
        </Suspense>
      </main>
    </>
  );
}

// The role comes from a cookie and the match from the database, so this renders per request.
async function RoleMatch({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [role, identity] = await Promise.all([getRole(), getIdentity()]);
  return role === "company" ? <CompanyMatch id={id} identity={identity} /> : <LabMatch id={id} identity={identity} />;
}

function BackLink({ label }: { label: string }) {
  return (
    <Link href="/matches" className="mb-4 inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900">
      <ArrowLeft className="size-4" />
      {label}
    </Link>
  );
}

async function CompanyMatch({ id, identity }: { id: string; identity: string }) {
  const match = await getCompanyMatch(id);
  if (!match) notFound();

  const [lab, challenge, messages, slots, calendar, invite, outcomes, nda] = await Promise.all([
    getLab(match.labId),
    getChallenge(match.challengeId),
    getMessages(match.id),
    getIntroCallSlots(),
    getIntroCallCalendar(),
    getLatestInvite(match.id),
    getCallOutcomes(match.id),
    getNdaState(match.id),
  ]);
  const [scope, project, closure] = await Promise.all([getScope(match.id), getProject(match.id), getClosure(match.id)]);
  const company = await getCompany(challenge.companyId);

  return (
    <>
      <BackLink label="My Challenges" />
      <MatchDetails
        key={match.id}
        matchId={match.id}
        viewer="company"
        identity={identity}
        status={match.status}
        counterpart={{
          name: lab.lead,
          subtitle: `${lab.name} · ${lab.responseTime}`,
          initials: initials(lab.lead),
          shortName: shortName(lab.lead),
        }}
        messages={toChat(messages)}
        slots={slots.map(toSlot)}
        calendar={calendar.map((day) => ({
          key: day.key,
          weekday: day.weekday,
          label: formatDay(day.times[0]),
          times: day.times.map(toSlot),
        }))}
        invite={toInvite(invite)}
        callEnded={callEnded(invite)}
        outcomes={outcomes}
        ndaSigned={ndaSigned(nda.signatures)}
        closure={closure}
        replyContext={{ challengeTitle: challenge.title, constraints: challenge.constraints, relevantWork: [] }}
        summary={<LabSummary lab={lab} score={match.score} />}
        links={
          <Link
            href={`/labs/${lab.id}`}
            className="flex items-center justify-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            View Lab Profile
          </Link>
        }
      >
        {(match.status === "project" || match.status === "completed") && (
          <ProjectCard
            matchId={match.id}
            viewer="company"
            identity={identity}
            status={match.status}
            counterpart={shortName(lab.lead)}
            scopeVersion={acceptedVersion(scope.versions)}
            startedAt={project.startedAt}
            milestones={project.milestones}
            reviews={project.reviews}
            now={new Date().toISOString()}
          />
        )}
        {(match.status === "scoping" || match.status === "project" || match.status === "completed") && (
          <NdaCard
            matchId={match.id}
            status={match.status}
            viewer="company"
            identity={identity}
            viewerName={company?.contact ?? ""}
            counterpart={shortName(lab.lead)}
            signatures={nda.signatures}
            data={nda.data}
          />
        )}
        {(match.status === "scoping" || match.status === "project" || match.status === "completed") && (
          <ScopeCard
            matchId={match.id}
            viewer="company"
            identity={identity}
            status={match.status}
            ndaSigned={ndaSigned(nda.signatures)}
            counterpart={shortName(lab.lead)}
            versions={scope.versions}
            comments={scope.comments}
            prefill={scopePrefill(challenge, lab.capacity, nda.data)}
          />
        )}
        <WhyMatched lab={lab} match={match} />
      </MatchDetails>
    </>
  );
}

async function LabMatch({ id, identity }: { id: string; identity: string }) {
  const found = await getLabMatch(id);
  if (!found) notFound();
  const { match, challenge, company } = found;

  const [messages, invite, lab, outcomes, nda, scope] = await Promise.all([
    getMessages(match.id),
    getLatestInvite(match.id),
    getLab(match.labId),
    getCallOutcomes(match.id),
    getNdaState(match.id),
    getScope(match.id),
  ]);
  const [project, closure] = await Promise.all([getProject(match.id), getClosure(match.id)]);

  return (
    <>
      <BackLink label="Conversations" />
      <MatchDetails
        key={match.id}
        matchId={match.id}
        viewer="researcher"
        identity={identity}
        status={match.status}
        counterpart={{
          name: company.contact,
          subtitle: `${company.name} · ${company.team}`,
          initials: initials(company.contact),
          shortName: shortName(company.contact),
        }}
        messages={toChat(messages)}
        slots={[]}
        calendar={[]}
        invite={toInvite(invite)}
        callEnded={callEnded(invite)}
        outcomes={outcomes}
        ndaSigned={ndaSigned(nda.signatures)}
        closure={closure}
        links={
          <Link
            href={`/companies/${company.id}`}
            className="flex items-center justify-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            View Company Profile
          </Link>
        }
        replyContext={{
          challengeTitle: challenge.title,
          constraints: challenge.constraints,
          relevantWork: lab.relevantWork,
        }}
        summary={<ChallengeSummary challenge={challenge} company={company} score={match.score} />}
      >
        {(match.status === "project" || match.status === "completed") && (
          <ProjectCard
            matchId={match.id}
            viewer="researcher"
            identity={identity}
            status={match.status}
            counterpart={shortName(company.contact)}
            scopeVersion={acceptedVersion(scope.versions)}
            startedAt={project.startedAt}
            milestones={project.milestones}
            reviews={project.reviews}
            now={new Date().toISOString()}
          />
        )}
        {(match.status === "scoping" || match.status === "project" || match.status === "completed") && (
          <NdaCard
            matchId={match.id}
            status={match.status}
            viewer="researcher"
            identity={identity}
            viewerName={lab.lead}
            counterpart={shortName(company.contact)}
            signatures={nda.signatures}
            data={nda.data}
          />
        )}
        {(match.status === "scoping" || match.status === "project" || match.status === "completed") && (
          <ScopeCard
            matchId={match.id}
            viewer="researcher"
            identity={identity}
            status={match.status}
            ndaSigned={ndaSigned(nda.signatures)}
            counterpart={shortName(company.contact)}
            versions={scope.versions}
            comments={scope.comments}
            prefill={scopePrefill(challenge, lab.capacity, nda.data)}
          />
        )}
        <ChallengeDetails challenge={challenge} match={match} />
      </MatchDetails>
    </>
  );
}

function LabSummary({ lab, score }: { lab: Lab; score: number }) {
  return (
    <div className="flex gap-5">
      <span className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-brand-50">
        <FlaskConical className="size-9 text-brand" />
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-start gap-2">
          <h2 className="text-lg font-semibold text-zinc-900">{lab.name}</h2>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
            {score}% match
          </span>
        </div>
        <p className="text-sm font-medium text-zinc-700">{lab.lead}</p>
        <p className="text-sm text-zinc-500">
          {lab.leadTitle} · {lab.institution}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {lab.areas.map((area) => (
            <span key={area} className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs text-zinc-700">
              {area}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function ChallengeSummary({ challenge, company, score }: { challenge: Challenge; company: Company; score: number }) {
  return (
    <div className="flex gap-5">
      <span
        className={`flex size-20 shrink-0 items-center justify-center rounded-lg text-2xl font-semibold text-white ${company.color}`}
      >
        {company.initial}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-start gap-2">
          <h2 className="text-lg font-semibold text-zinc-900">{challenge.title}</h2>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
            {score}% match
          </span>
        </div>
        <p className="text-sm font-medium text-zinc-700">{company.name}</p>
        <p className="text-sm text-zinc-500">
          {company.contact}, {company.team} · {challenge.engagementType}
        </p>
      </div>
    </div>
  );
}

function DetailRows({
  title,
  subtitle,
  rows,
}: {
  title: string;
  subtitle: string;
  rows: { label: string; value: ReactNode }[];
}) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-6">
      <h2 className="text-lg font-semibold text-zinc-900">{title}</h2>
      <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>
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

const Chips = ({ items }: { items: string[] }) => (
  <div className="flex flex-wrap gap-1.5">
    {items.map((item) => (
      <span key={item} className="rounded-full border border-brand bg-brand-50 px-2.5 py-0.5 text-xs text-brand">
        {item}
      </span>
    ))}
  </div>
);

const Checklist = ({ items }: { items: string[] }) => (
  <ul className="flex flex-col gap-1">
    {items.map((item) => (
      <li key={item} className="flex gap-2">
        <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />
        {item}
      </li>
    ))}
  </ul>
);

function WhyMatched({ lab, match }: { lab: Lab; match: Match }) {
  return (
    <DetailRows
      title="Why this is a strong match"
      subtitle={`How ${shortName(lab.lead)}'s lab lines up with your challenge.`}
      rows={[
        { label: "Shared research areas", value: <Chips items={match.sharedAreas} /> },
        { label: "Relevant work", value: <Checklist items={lab.relevantWork} /> },
        { label: "Capacity", value: lab.capacity },
        { label: "Engagement types", value: lab.engagementTypes.join(", ") },
        { label: "Data handling", value: lab.dataHandling },
      ]}
    />
  );
}

// The intake answers a lab needs to judge the challenge (build plan #5). Empty answers are left out.
function intakeRows(intake: Challenge["intake"]) {
  if (!intake) return [];
  const rows: { label: string; value: ReactNode }[] = [
    { label: "Why it matters", value: intake.whyImportant },
    { label: "Tried so far", value: intake.tried },
    { label: "What's blocking them", value: intake.blockers.length ? <Chips items={intake.blockers} /> : "" },
    { label: "They can provide", value: intake.resources.length ? <Checklist items={intake.resources} /> : "" },
    { label: "Not shared before selection", value: intake.notShared },
    { label: "Sharing sensitive information", value: intake.confidentiality },
    {
      label: "Time expected",
      value: [intake.duration, intake.hours && `${intake.hours} a week`].filter(Boolean).join(" · "),
    },
  ];
  return rows.filter((row) => row.value);
}

function ChallengeDetails({ challenge, match }: { challenge: Challenge; match: Match }) {
  return (
    <DetailRows
      title="The challenge"
      subtitle="What the company shared. Detailed data comes later, after an NDA."
      rows={[
        { label: "Goal", value: <Checklist items={challenge.goal} /> },
        ...intakeRows(challenge.intake),
        { label: "Constraints", value: <Checklist items={challenge.constraints} /> },
        { label: "Research areas", value: <Chips items={challenge.tags} /> },
        { label: "Why we matched you", value: match.whyMatched },
        { label: "Shared areas", value: <Chips items={match.sharedAreas} /> },
      ]}
    />
  );
}

// The lab's starting draft: the challenge, the lab's capacity and the shared data details.
function scopePrefill(challenge: Challenge, capacity: string, data: DataDetails) {
  return draftFrom({
    duration: challenge.duration,
    goal: challenge.goal,
    capacity,
    engagementType: challenge.engagementType,
    budget: "",
    dataWhat: data.what,
    dataAccess: data.access,
  });
}

// The scope version both sides accepted, which the project follows.
const acceptedVersion = (versions: ScopeVersion[]) =>
  versions.find((v) => v.acceptedBy.includes("company") && v.acceptedBy.includes("researcher"))?.version ?? null;
