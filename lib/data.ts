import { connection } from "next/server";
import { pool } from "@/lib/db";
import type { FunnelCounts } from "@/lib/metrics";
import type { DataDetails, Signatures } from "@/lib/nda";
import type { ScopeComment, ScopeVersion } from "@/lib/scope";
import type { ProjectMilestone, Review } from "@/lib/project";
import type { CallOutcome, CallStatus, Closure } from "@/lib/pipeline";
import { matchScore } from "@/lib/matching";
import { getCompanyId, getLabId } from "@/lib/role";
import { bookableDays, dayTimes, nextSlots } from "@/lib/slots";
import type { Challenge, Company, CompanyProfile, Lab, Match, Message } from "@/lib/demo-data";

// Reads for the pages. Every call waits for a request (connection()), so the data is
// always fresh and never baked into the prerendered shell. Callers must sit in <Suspense>.

// Reads for the signed-in company or lab use getCompanyId() / getLabId() from the cookies.

const challengeColumns = `c.id, c.company_id AS "companyId", c.title, c.engagement_type AS "engagementType",
  c.goal, c.research_areas AS "researchAreas", c.tags, c.constraints, c.duration, c.details,
  json_build_object('whyImportant', c.why_important, 'tried', c.tried, 'blockers', c.blockers,
    'resources', c.shareable_resources, 'notShared', c.not_shared, 'confidentiality', c.confidentiality,
    'engagementType', c.engagement_type, 'duration', c.duration_bucket, 'hours', c.hours_per_week) AS intake`;
// The answer to a match's latest intro-call invite (pending, accepted, declined), or null.
const latestCall = `(SELECT status FROM intro_invites WHERE match_id = m.id ORDER BY created_at DESC LIMIT 1)`;
// True when the booked call has ended and this side hasn't said how it went (build plan #16 part A).
const needsAnswer = (side: "company" | "researcher") => `(m.status = 'intro_scheduled' AND ${latestCall} = 'accepted'
  AND (SELECT starts_at FROM intro_invites WHERE match_id = m.id ORDER BY created_at DESC LIMIT 1)
    + interval '30 minutes' <= now()
  AND NOT EXISTS (SELECT 1 FROM call_outcomes o WHERE o.match_id = m.id AND o.side = '${side}'))`;
// What this side has to do with the scope, as a list label, or NULL (build plan #16 part C).
const latestSentScope = `(SELECT id FROM scopes WHERE match_id = m.id AND sent_at IS NOT NULL ORDER BY version DESC LIMIT 1)`;
const accepted = (side: string) =>
  `EXISTS (SELECT 1 FROM scope_acceptances a WHERE a.scope_id = ${latestSentScope} AND a.side = '${side}')`;
const bothSigned = `(SELECT count(*) FROM nda_signatures n WHERE n.match_id = m.id) = 2`;
const toReview = (side: string) =>
  `(m.status = 'completed' AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.match_id = m.id AND r.side = '${side}'))`;
const todo = (side: "company" | "researcher") =>
  side === "company"
    ? `CASE WHEN m.status = 'scoping' AND ${latestSentScope} IS NOT NULL AND NOT ${accepted("company")}
         THEN 'Review the scope'
         WHEN m.status = 'project' AND EXISTS (SELECT 1 FROM milestones x WHERE x.match_id = m.id
           AND x.delivered_at IS NOT NULL AND x.confirmed_at IS NULL) THEN 'Milestone to confirm'
         WHEN ${toReview("company")} THEN 'Leave a review' END`
    : `CASE WHEN m.status = 'scoping' AND ${bothSigned} AND ${latestSentScope} IS NULL THEN 'Draft the scope'
         WHEN m.status = 'scoping' AND ${accepted("company")} AND NOT ${accepted("researcher")}
         THEN 'Accept the scope'
         WHEN m.status = 'project' AND EXISTS (SELECT 1 FROM milestones x WHERE x.match_id = m.id
           AND x.delivered_at IS NULL AND x.change_request <> '') THEN 'Changes requested'
         WHEN ${toReview("researcher")} THEN 'Leave a review' END`;
// True when the match is in scoping and this side hasn't signed the NDA (build plan #16 part B).
const ndaToSign = (side: "company" | "researcher") => `(m.status = 'scoping'
  AND NOT EXISTS (SELECT 1 FROM nda_signatures n WHERE n.match_id = m.id AND n.side = '${side}'))`;
const matchColumns = `m.id, m.challenge_id AS "challengeId", m.lab_id AS "labId", m.score, m.status,
  m.why_matched AS "whyMatched", m.shared_areas AS "sharedAreas"`;
const labColumns = `l.id, l.name, l.lead, l.lead_title AS "leadTitle", l.institution, l.areas, l.focus,
  l.capacity, l.engagement_types AS "engagementTypes", l.relevant_work AS "relevantWork",
  l.data_handling AS "dataHandling", l.response_time AS "responseTime"`;

async function query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  await connection();
  const { rows } = await pool.query(sql, params);
  return rows as T[];
}

export async function getLabs() {
  return query<Lab>(`SELECT ${labColumns} FROM labs l ORDER BY l.id`);
}

export async function getCompanies() {
  return query<Company>(`SELECT id, name, team, contact, initial, color FROM companies ORDER BY id`);
}

export async function getCompany(id: string) {
  const [company] = await query<Company>(
    `SELECT id, name, team, contact, initial, color FROM companies WHERE id = $1`,
    [id],
  );
  return company;
}

export async function getLab(id: string) {
  const [lab] = await query<Lab>(`SELECT ${labColumns} FROM labs l WHERE l.id = $1`, [id]);
  return lab;
}

// Sidebar badges, counting what needs the user. `main` is on My Challenges (company) or
// New Matches (lab); `conversations` is on the lab's Conversations.
export async function getBadgeCounts(role: "company" | "researcher") {
  const [row] = await query<{ main: number; conversations: number }>(
    role === "company"
      ? // Labs waiting on the company: said yes with no invite yet, asked for another time, or
        // had the call and wait to hear how it went.
        `SELECT count(*)::int AS main, 0 AS conversations
         FROM matches m JOIN challenges c ON c.id = m.challenge_id
         WHERE c.company_id = $1 AND (m.status = 'interested'
           OR (m.status = 'intro_scheduled' AND ${latestCall} = 'declined') OR ${needsAnswer("company")}
           OR ${ndaToSign("company")} OR ${todo("company")} IS NOT NULL)`
      : // New Matches: unanswered challenges. Conversations: invites, or calls to say how they went.
        `SELECT count(*) FILTER (WHERE m.status = 'notified')::int AS main,
           count(*) FILTER (WHERE (m.status = 'intro_scheduled' AND ${latestCall} = 'pending')
             OR ${needsAnswer("researcher")} OR ${ndaToSign("researcher")}
             OR ${todo("researcher")} IS NOT NULL)::int AS conversations
         FROM matches m WHERE m.lab_id = $1`,
    [role === "company" ? await getCompanyId() : await getLabId()],
  );
  return row;
}

// Challenges recommended to a lab, best match first.
export async function getRecommendations(labId: string) {
  const rows = await query<Challenge & { match: Match; company: Company }>(
    `SELECT ${challengeColumns},
       json_build_object('id', m.id, 'challengeId', m.challenge_id, 'labId', m.lab_id,
         'score', m.score, 'status', m.status, 'whyMatched', m.why_matched,
         'sharedAreas', m.shared_areas) AS match,
       json_build_object('id', co.id, 'name', co.name, 'team', co.team, 'contact', co.contact,
         'initial', co.initial, 'color', co.color) AS company
     FROM matches m
     JOIN challenges c ON c.id = m.challenge_id
     JOIN companies co ON co.id = c.company_id
     WHERE m.lab_id = $1 AND m.status <> 'suggested'
     ORDER BY m.score DESC, c.created_at DESC`,
    [labId],
  );
  return rows.map(({ match, company, ...challenge }) => ({ match, company, challenge }));
}

// One of the signed-in company's matches, or nothing if the id isn't one of them.
export type CompanyWithProfile = Company & CompanyProfile;

export async function getCompanyProfile(id: string) {
  const [company] = await query<CompanyWithProfile>(
    `SELECT id, name, team, contact, initial, color, about, website, stage, size, location,
       data_sharing AS "dataSharing", budget, engagement_types AS "engagementTypes",
       past_collaborations AS "pastCollaborations"
     FROM companies WHERE id = $1`,
    [id],
  );
  return company;
}

export async function getChallenge(id: string) {
  const [challenge] = await query<Challenge>(`SELECT ${challengeColumns} FROM challenges c WHERE c.id = $1`, [id]);
  return challenge;
}

export async function getCompanyMatch(matchId: string) {
  const [match] = await query<Match>(
    `SELECT ${matchColumns} FROM matches m JOIN challenges c ON c.id = m.challenge_id
     WHERE c.company_id = $1 AND m.id = $2`,
    [await getCompanyId(), matchId],
  );
  return match;
}

export type MatchSummary = Match & {
  callStatus: CallStatus | null;
  needsAnswer: boolean;
  ndaToSign: boolean;
  todo: string | null;
  challengeTitle: string;
  labName: string;
  labLead: string;
  lastMessage: string | null;
};

// All the signed-in company's matches for the Matches list, grouped by challenge (newest
// challenge first); within a challenge, the most recent yes first, then by score.
export async function getCompanyMatches() {
  return query<MatchSummary>(
    `SELECT ${matchColumns}, c.title AS "challengeTitle", l.name AS "labName", l.lead AS "labLead",
       (SELECT body FROM messages WHERE match_id = m.id ORDER BY sent_at DESC LIMIT 1) AS "lastMessage",
       ${latestCall} AS "callStatus", ${needsAnswer("company")} AS "needsAnswer",
       ${ndaToSign("company")} AS "ndaToSign", ${todo("company")} AS "todo"
     FROM matches m
     JOIN challenges c ON c.id = m.challenge_id
     JOIN labs l ON l.id = m.lab_id
     WHERE c.company_id = $1
     ORDER BY c.created_at DESC, m.interested_at DESC NULLS LAST, m.score DESC`,
    [await getCompanyId()],
  );
}

// One of the signed-in lab's matches, with its challenge and company, or nothing if the id
// isn't the lab's.
export async function getLabMatch(matchId: string) {
  const [row] = await query<Challenge & { match: Match; company: Company }>(
    `SELECT ${challengeColumns},
       json_build_object('id', m.id, 'challengeId', m.challenge_id, 'labId', m.lab_id,
         'score', m.score, 'status', m.status, 'whyMatched', m.why_matched,
         'sharedAreas', m.shared_areas) AS match,
       json_build_object('id', co.id, 'name', co.name, 'team', co.team, 'contact', co.contact,
         'initial', co.initial, 'color', co.color) AS company
     FROM matches m
     JOIN challenges c ON c.id = m.challenge_id
     JOIN companies co ON co.id = c.company_id
     WHERE m.lab_id = $1 AND m.id = $2 AND m.status <> 'suggested'`,
    [await getLabId(), matchId],
  );
  if (!row) return undefined;
  const { match, company, ...challenge } = row;
  return { match, company, challenge: challenge as Challenge };
}

export type ConversationSummary = Match & {
  callStatus: CallStatus | null;
  needsAnswer: boolean;
  ndaToSign: boolean;
  todo: string | null;
  challengeTitle: string;
  companyName: string;
  companyInitial: string;
  companyColor: string;
  contact: string;
  lastMessage: string | null;
};

// The signed-in lab's conversations: matches it said yes to, most recent yes first.
export async function getLabConversations() {
  return query<ConversationSummary>(
    `SELECT ${matchColumns}, c.title AS "challengeTitle", co.name AS "companyName",
       co.initial AS "companyInitial", co.color AS "companyColor", co.contact,
       (SELECT body FROM messages WHERE match_id = m.id ORDER BY sent_at DESC LIMIT 1) AS "lastMessage",
       ${latestCall} AS "callStatus", ${needsAnswer("researcher")} AS "needsAnswer",
       ${ndaToSign("researcher")} AS "ndaToSign", ${todo("researcher")} AS "todo"
     FROM matches m
     JOIN challenges c ON c.id = m.challenge_id
     JOIN companies co ON co.id = c.company_id
     WHERE m.lab_id = $1 AND m.status IN ('interested', 'intro_scheduled', 'scoping', 'project', 'completed', 'closed')
     ORDER BY m.interested_at DESC NULLS LAST, m.score DESC`,
    [await getLabId()],
  );
}

export async function getMessages(matchId: string) {
  return query<Message>(
    `SELECT id, match_id AS "matchId", sender AS "from", body, sent_at AS "sentAt"
     FROM messages WHERE match_id = $1 ORDER BY sent_at`,
    [matchId],
  );
}

// Times offered for an intro call: the next few business days (lib/slots.ts).
export async function getIntroCallSlots() {
  await connection();
  return nextSlots(new Date());
}

// Every bookable day and its half-hour start times, for the calendar picker (build plan #12c).
export async function getIntroCallCalendar() {
  await connection();
  return bookableDays(new Date()).map((day) => ({ key: day.key, weekday: day.weekday, times: dayTimes(day) }));
}

export type Invite = { id: string; startsAt: string; status: CallStatus };

export async function getLatestInvite(matchId: string): Promise<Invite | undefined> {
  const [invite] = await query<{ id: string; startsAt: Date; status: CallStatus }>(
    `SELECT id, starts_at AS "startsAt", status FROM intro_invites WHERE match_id = $1
     ORDER BY created_at DESC LIMIT 1`,
    [matchId],
  );
  return invite && { ...invite, startsAt: invite.startsAt.toISOString() };
}

// The matchmaker console's inbox (build plan #7): challenges waiting for review, oldest first,
// each with every lab and the suggestion for it, if the area-overlap rule made one.
export type ReviewItem = {
  challenge: Challenge;
  company: Company;
  submittedAt: string;
  labs: { lab: Lab; suggested: boolean; score: number; whyMatched: string; sharedAreas: string[] }[];
};

export async function getReviewInbox(): Promise<{ review: boolean; items: ReviewItem[] }> {
  const [challenges, suggestions, labs, settings] = await Promise.all([
    query<Challenge & { company: Company; submittedAt: string }>(
      `SELECT ${challengeColumns}, c.created_at AS "submittedAt",
         json_build_object('id', co.id, 'name', co.name, 'team', co.team, 'contact', co.contact,
           'initial', co.initial, 'color', co.color) AS company
       FROM challenges c JOIN companies co ON co.id = c.company_id
       WHERE c.in_review ORDER BY c.created_at`,
    ),
    query<Match>(`SELECT ${matchColumns} FROM matches m WHERE m.status = 'suggested'`),
    query<Lab>(`SELECT ${labColumns} FROM labs l ORDER BY l.name`),
    query<{ value: string }>(`SELECT value FROM settings WHERE key = 'review'`),
  ]);
  const items = challenges.map(({ company, submittedAt, ...challenge }) => ({
    challenge: challenge as Challenge,
    company,
    submittedAt,
    labs: labs
      .map((lab) => {
        const match = suggestions.find((m) => m.challengeId === challenge.id && m.labId === lab.id);
        const sharedAreas = lab.areas.filter((a) => challenge.researchAreas.includes(a));
        return {
          lab,
          suggested: Boolean(match),
          score: match?.score ?? matchScore(sharedAreas.length),
          whyMatched: match?.whyMatched ?? "",
          sharedAreas,
        };
      })
      .sort((a, b) => Number(b.suggested) - Number(a.suggested) || b.sharedAreas.length - a.sharedAreas.length),
  }));
  return { review: settings[0]?.value === "on", items };
}

// How each side said the intro call went (build plan #16 part A).
export async function getCallOutcomes(
  matchId: string,
): Promise<Partial<Record<"company" | "researcher", CallOutcome>>> {
  const rows = await query<CallOutcome & { side: "company" | "researcher" }>(
    `SELECT side, choice, reason FROM call_outcomes WHERE match_id = $1`,
    [matchId],
  );
  return Object.fromEntries(rows.map(({ side, ...outcome }) => [side, outcome]));
}

// The experiment funnel (build plan #8), from live activity only: seed and demo rows are left out.
export async function getFunnelCounts(): Promise<FunnelCounts> {
  const [row] = await query<FunnelCounts>(
    `SELECT
       (SELECT count(*) FROM events WHERE kind = 'intake_started' AND source = 'live')::int AS "intakeStarted",
       (SELECT count(*) FROM challenges WHERE source = 'live')::int AS "challengesSubmitted",
       (SELECT count(DISTINCT m.challenge_id) FROM matches m JOIN challenges c ON c.id = m.challenge_id
         WHERE c.source = 'live' AND m.status <> 'suggested')::int AS "challengesMatched",
       (SELECT count(*) FROM matches WHERE source = 'live' AND status <> 'suggested')::int AS "labsNotified",
       (SELECT count(*) FROM matches WHERE source = 'live' AND interested_at IS NOT NULL)::int AS "labsInterested",
       (SELECT count(*) FROM matches m WHERE m.source = 'live'
         AND EXISTS (SELECT 1 FROM messages WHERE match_id = m.id AND sender = 'company' AND source = 'live')
         AND EXISTS (SELECT 1 FROM messages WHERE match_id = m.id AND sender = 'researcher' AND source = 'live')
       )::int AS "twoWayConversations",
       (SELECT count(*) FROM intro_invites WHERE source = 'live')::int AS "invitesSent",
       (SELECT count(*) FROM intro_invites WHERE source = 'live' AND status = 'accepted')::int AS "invitesAccepted",
       (SELECT count(*) FROM call_outcomes WHERE source = 'live')::int AS "callsAnswered",
       (SELECT count(*) FROM call_outcomes WHERE source = 'live' AND choice = 'continue')::int AS "callsContinued",
       (SELECT count(*) FROM matches WHERE source = 'live'
         AND status IN ('scoping', 'project', 'completed'))::int AS "scopingReached",
       (SELECT count(*) FROM matches WHERE source = 'live' AND project_started_at IS NOT NULL)::int AS "projectsStarted",
       (SELECT count(*) FROM matches WHERE source = 'live' AND status = 'completed')::int AS "projectsCompleted"`,
  );
  return row;
}

// The NDA signatures and the data details for one match (build plan #16 part B). Callers must
// already have checked the match is the viewer's.
export async function getNdaState(matchId: string): Promise<{ signatures: Signatures; data: DataDetails }> {
  const [signatures, [data]] = await Promise.all([
    query<{ side: "company" | "researcher"; name: string; signedAt: string }>(
      `SELECT side, name, signed_at AS "signedAt" FROM nda_signatures WHERE match_id = $1`,
      [matchId],
    ),
    query<DataDetails>(
      `SELECT data_what AS what, data_format AS format, data_size AS size, data_access AS access
       FROM matches WHERE id = $1`,
      [matchId],
    ),
  ]);
  return {
    signatures: Object.fromEntries(signatures.map(({ side, ...sig }) => [side, sig])),
    data: data ?? { what: "", format: "", size: "", access: "" },
  };
}

// Every version of a match's scope, oldest first, with who accepted each, and the comments
// (build plan #16 part C). Callers must already have checked the match is the viewer's.
export async function getScope(matchId: string): Promise<{ versions: ScopeVersion[]; comments: ScopeComment[] }> {
  const [versions, comments] = await Promise.all([
    query<ScopeVersion>(
      `SELECT s.id, s.version, s.approach, s.milestones, s.timeline, s.team, s.engagement, s.data,
         s.ip_terms AS "ipTerms", s.ip_notes AS "ipNotes", s.sent_at AS "sentAt",
         coalesce((SELECT array_agg(side ORDER BY side) FROM scope_acceptances WHERE scope_id = s.id), '{}') AS "acceptedBy"
       FROM scopes s WHERE s.match_id = $1 ORDER BY s.version`,
      [matchId],
    ),
    query<ScopeComment>(
      `SELECT c.id, s.version, c.section, c.side, c.body
       FROM scope_comments c JOIN scopes s ON s.id = c.scope_id
       WHERE s.match_id = $1 ORDER BY c.created_at`,
      [matchId],
    ),
  ]);
  return { versions, comments };
}

// A project's start, milestones and reviews (build plan #16 part D). Callers must already have
// checked the match is the viewer's.
export async function getProject(matchId: string) {
  const [[match], milestones, reviews] = await Promise.all([
    query<{ startedAt: string | null }>(`SELECT project_started_at AS "startedAt" FROM matches WHERE id = $1`, [
      matchId,
    ]),
    query<ProjectMilestone>(
      `SELECT id, title, due, deliverable, delivered_at AS "deliveredAt", note, change_request AS "changeRequest",
         confirmed_at AS "confirmedAt"
       FROM milestones WHERE match_id = $1 ORDER BY position`,
      [matchId],
    ),
    query<Review & { side: "company" | "researcher" }>(`SELECT side, rating, body FROM reviews WHERE match_id = $1`, [
      matchId,
    ]),
  ]);
  return {
    startedAt: match?.startedAt ?? null,
    milestones,
    reviews: Object.fromEntries(reviews.map(({ side, ...r }) => [side, r])) as Partial<
      Record<"company" | "researcher", Review>
    >,
  };
}

export type ProjectListItem = {
  matchId: string;
  title: string;
  partner: string; // the lab or company name
  status: "project" | "completed";
  startedAt: string | null;
  confirmed: number;
  total: number;
  next: string | null; // the first milestone not yet confirmed
};

// This side's running and completed projects, newest first.
export async function getProjects(role: "company" | "researcher"): Promise<ProjectListItem[]> {
  const own = role === "company" ? "c.company_id = $1" : "m.lab_id = $1";
  return query<ProjectListItem>(
    `SELECT m.id AS "matchId", c.title, ${role === "company" ? "l.name" : "co.name"} AS partner, m.status,
       m.project_started_at AS "startedAt",
       (SELECT count(*) FROM milestones x WHERE x.match_id = m.id AND x.confirmed_at IS NOT NULL)::int AS confirmed,
       (SELECT count(*) FROM milestones x WHERE x.match_id = m.id)::int AS total,
       (SELECT title FROM milestones x WHERE x.match_id = m.id AND x.confirmed_at IS NULL
        ORDER BY position LIMIT 1) AS next
     FROM matches m JOIN challenges c ON c.id = m.challenge_id JOIN labs l ON l.id = m.lab_id
       JOIN companies co ON co.id = c.company_id
     WHERE ${own} AND m.status IN ('project', 'completed')
     ORDER BY m.status = 'completed', m.project_started_at DESC NULLS LAST`,
    [role === "company" ? await getCompanyId() : await getLabId()],
  );
}

// Who closed a match, why and from which step, or null (build plan #16). Callers must already
// have checked the match is the viewer's.
export async function getClosure(matchId: string): Promise<Closure | null> {
  const [row] = await query<Closure>(
    `SELECT closed_by AS by, closed_reason AS reason, closed_from AS "from"
     FROM matches WHERE id = $1 AND status = 'closed' AND closed_by IS NOT NULL`,
    [matchId],
  );
  return row ?? null;
}
