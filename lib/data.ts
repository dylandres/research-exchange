import { connection } from "next/server";
import { pool } from "@/lib/db";
import type { Challenge, Company, Lab, Match, Message } from "@/lib/demo-data";

// Reads for the pages. Every call waits for a request (connection()), so the data is
// always fresh and never baked into the prerendered shell. Callers must sit in <Suspense>.

// The demo company and lab that the role switcher signs in as.
export const DEMO_COMPANY_ID = "meridian";
export const DEMO_LAB_ID = "ct-applied-ai";

const challengeColumns = `c.id, c.company_id AS "companyId", c.title, c.engagement_type AS "engagementType",
  c.goal, c.research_areas AS "researchAreas", c.tags, c.constraints, c.duration, c.details`;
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

export async function getLab(id: string) {
  const [lab] = await query<Lab>(`SELECT ${labColumns} FROM labs l WHERE l.id = $1`, [id]);
  return lab;
}

// Sidebar badge: matches on the demo company's challenges, or for the demo lab.
export async function getMatchCount(role: "company" | "researcher") {
  const [row] = await query<{ count: number }>(
    role === "company"
      ? `SELECT count(*)::int AS count FROM matches m JOIN challenges c ON c.id = m.challenge_id
         WHERE c.company_id = $1`
      : `SELECT count(*)::int AS count FROM matches m WHERE m.lab_id = $1`,
    [role === "company" ? DEMO_COMPANY_ID : DEMO_LAB_ID],
  );
  return row.count;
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
     WHERE m.lab_id = $1
     ORDER BY m.score DESC, c.created_at DESC`,
    [labId],
  );
  return rows.map(({ match, company, ...challenge }) => ({ match, company, challenge }));
}

// The demo company's match to show on Match Details: the most recent one a lab
// said yes to, or its best match if no lab has yet.
export async function getFeaturedMatch() {
  const [match] = await query<Match>(
    `SELECT ${matchColumns} FROM matches m JOIN challenges c ON c.id = m.challenge_id
     WHERE c.company_id = $1
     ORDER BY m.interested_at DESC NULLS LAST, m.score DESC
     LIMIT 1`,
    [DEMO_COMPANY_ID],
  );
  return match;
}

export async function getMessages(matchId: string) {
  return query<Message>(
    `SELECT id, match_id AS "matchId", sender AS "from", body, sent_at AS "sentAt"
     FROM messages WHERE match_id = $1 ORDER BY sent_at`,
    [matchId],
  );
}

export async function getIntroCallSlots() {
  const rows = await query<{ startsAt: Date }>(
    `SELECT starts_at AS "startsAt" FROM intro_call_slots ORDER BY starts_at`,
  );
  return rows.map((r) => r.startsAt.toISOString());
}

export async function getLatestInvite(matchId: string) {
  const [invite] = await query<{ startsAt: Date }>(
    `SELECT starts_at AS "startsAt" FROM intro_invites WHERE match_id = $1
     ORDER BY created_at DESC LIMIT 1`,
    [matchId],
  );
  return invite?.startsAt.toISOString();
}
