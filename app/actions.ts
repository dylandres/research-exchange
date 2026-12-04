"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { pool } from "@/lib/db";
import {
  companyStages,
  engagementTypes,
  intakeOptions,
  type IntakeAnswers,
  type Lab,
  type MatchStatus,
  type Role,
} from "@/lib/demo-data";
import { formatSlot } from "@/lib/format";
import { challengeDetails, cleanText, durationLabel, matchLabs, matchScore, toLines } from "@/lib/matching";
import {
  callTurn,
  canEndMatch,
  canRecordOutcome,
  endedMessage,
  inviteReply,
  isConversationOpen,
  notFitReasons,
  outcomeMessage,
  statusAfterOutcomes,
  type CallChoice,
  type CallOutcome,
  type CallStatus,
} from "@/lib/pipeline";
import {
  COMPANY_COOKIE,
  getCompanyId,
  getIdentity,
  getLabId,
  getRole,
  LAB_COOKIE,
  ROLE_COOKIE,
  roleHome,
  DEMO_COOKIE,
  isDemo,
} from "@/lib/role";
import { rememberForDemo, resetDemoData, writeSource } from "@/lib/demo-mode";
import { isBookable } from "@/lib/slots";
import { canShareData, signedMessage, type DataDetails } from "@/lib/nda";
import {
  cleanScope,
  scopeAcceptedMessage,
  scopeSections,
  scopeSentMessage,
  sendProblems,
  type ScopeFields,
  type ScopeSection,
} from "@/lib/scope";
import { changesMessage, completedMessage, confirmedMessage, deliveredMessage, MAX_RATING } from "@/lib/project";
import { ADMIN_COOKIE, adminToken, isAdmin, reviewEnabled } from "@/lib/admin";

export async function setRole(formData: FormData) {
  const role = formData.get("role") === "researcher" ? "researcher" : "company";
  (await cookies()).set(ROLE_COOKIE, role, { maxAge: 60 * 60 * 24 * 365 });
  redirect(roleHome[role]);
}

// Demo mode (build plan #4): turn it on before presenting, so everything done during the demo
// can be reset afterwards. The banner shows while it's on.
export async function setDemoMode(formData: FormData) {
  const on = formData.get("demo") === "on";
  const jar = await cookies();
  if (on) jar.set(DEMO_COOKIE, "1", { maxAge: 60 * 60 * 12 });
  else jar.delete(DEMO_COOKIE);
  refresh();
}

// Delete everything created in demo mode and undo its changes (lib/demo-mode.ts).
export async function resetDemo() {
  if (!(await isDemo())) throw new Error("Demo mode is off.");
  await resetDemoData();
  refresh();
}

// Sign in as another company (on the company side) or another lab (on the researcher side).
export async function setAccount(formData: FormData) {
  const role = await getRole();
  const id = String(formData.get("account") ?? "");
  const { rowCount } = await pool.query(
    role === "company" ? `SELECT 1 FROM companies WHERE id = $1` : `SELECT 1 FROM labs WHERE id = $1`,
    [id],
  );
  if (!rowCount) throw new Error("Unknown account.");
  (await cookies()).set(role === "company" ? COMPANY_COOKIE : LAB_COOKIE, id, { maxAge: 60 * 60 * 24 * 365 });
  redirect(roleHome[role]);
}

// Saves a company's challenge and notifies every lab that shares a research area.
// Matching is a simple area overlap for now; the team still matches by hand.
export async function submitChallenge(
  input: {
    problem: string;
    goal: string;
    researchAreas: string[];
    constraints: string;
  } & IntakeAnswers,
): Promise<{ labs: Lab[]; review: boolean }> {
  if ((await getRole()) !== "company") throw new Error("Only a company can submit a challenge.");
  const companyId = await getCompanyId();
  const source = await writeSource();
  const title = cleanText(input.problem);
  const goal = toLines(input.goal);
  const areas = input.researchAreas.map(cleanText).filter(Boolean).slice(0, 10);
  if (!title || goal.length === 0 || areas.length === 0) {
    throw new Error("Problem statement, goal and at least one research area are required.");
  }
  const constraints = toLines(input.constraints);
  // The rest of the intake form (build plan #5). Choices must be one of the form's options.
  const oneOf = (value: string, options: string[]) => (options.includes(value) ? value : "");
  const intake = {
    whyImportant: cleanText(input.whyImportant ?? ""),
    tried: cleanText(input.tried ?? ""),
    blockers: (input.blockers ?? []).filter((b) => intakeOptions.blockers.includes(b)),
    resources: (input.resources ?? []).filter((r) => intakeOptions.resources.includes(r)),
    notShared: cleanText(input.notShared ?? ""),
    confidentiality: oneOf(input.confidentiality, intakeOptions.confidentiality),
    engagementType: oneOf(input.engagementType, engagementTypes),
    duration: oneOf(input.duration, intakeOptions.duration),
    hours: oneOf(input.hours, intakeOptions.hours),
  };
  if (!intake.confidentiality || !intake.engagementType || !intake.duration || !intake.hours) {
    throw new Error("Confidentiality, engagement type, duration and hours per week are required.");
  }

  const { rows: labs } = await pool.query<Lab>(
    `SELECT id, name, lead, lead_title AS "leadTitle", institution, areas, focus, capacity,
       engagement_types AS "engagementTypes", relevant_work AS "relevantWork",
       data_handling AS "dataHandling", response_time AS "responseTime"
     FROM labs ORDER BY id`,
  );
  const matched = matchLabs(labs, areas);
  // With review on, the matches wait as suggestions until the team sends them from /admin.
  const review = await reviewEnabled(pool);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const {
      rows: [challenge],
    } = await client.query<{ id: string }>(
      `INSERT INTO challenges (company_id, title, engagement_type, goal, research_areas, tags,
         constraints, duration, details, source, why_important, tried, blockers, shareable_resources,
         not_shared, confidentiality, duration_bucket, hours_per_week, in_review)
       VALUES ($1, $2, $3, $4, $5, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
       RETURNING id`,
      [
        companyId,
        title,
        intake.engagementType,
        goal,
        areas,
        constraints,
        durationLabel(intake.duration),
        challengeDetails(intake),
        source,
        intake.whyImportant,
        intake.tried,
        intake.blockers,
        intake.resources,
        intake.notShared,
        intake.confidentiality,
        intake.duration,
        intake.hours,
        review,
      ],
    );
    for (const m of matched) {
      await client.query(
        `INSERT INTO matches (challenge_id, lab_id, score, why_matched, shared_areas, source, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [challenge.id, m.lab.id, m.score, m.whyMatched, m.sharedAreas, source, review ? "suggested" : "notified"],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  refresh();
  return { labs: matched.map((m) => m.lab), review };
}

// ---- Matchmaker console (/admin, build plan #7) ----

export async function adminSignIn(formData: FormData): Promise<{ error?: string }> {
  const token = adminToken(String(formData.get("passcode") ?? ""));
  if (!token) return { error: "That passcode isn't right." };
  (await cookies()).set(ADMIN_COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 12 });
  refresh();
  return {};
}

export async function adminSignOut() {
  (await cookies()).delete(ADMIN_COOKIE);
  refresh();
}

export async function setReview(on: boolean) {
  if (!(await isAdmin())) throw new Error("Sign in to the console first.");
  await pool.query(
    `INSERT INTO settings (key, value) VALUES ('review', $1)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [on ? "on" : "off"],
  );
  refresh();
}

// Sends a challenge in review to the labs the team picked, with their edited notes. Picked labs
// that weren't suggested are added (matching by hand); suggestions left out are dropped.
export async function sendToLabs(challengeId: string, picks: { labId: string; whyMatched: string }[]) {
  if (!(await isAdmin())) throw new Error("Sign in to the console first.");
  const chosen = new Map(
    picks.map((p) => [cleanText(p.labId), cleanText(p.whyMatched)] as const).filter(([id, note]) => id && note),
  );
  if (chosen.size === 0) throw new Error("Pick at least one lab and say why it fits.");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const {
      rows: [challenge],
    } = await client.query<{ research_areas: string[] }>(
      `SELECT research_areas FROM challenges WHERE id = $1 AND in_review FOR UPDATE`,
      [challengeId],
    );
    if (!challenge) throw new Error("That challenge isn't waiting for review.");
    const { rows: labs } = await client.query<{ id: string; areas: string[] }>(
      `SELECT id, areas FROM labs WHERE id = ANY($1)`,
      [[...chosen.keys()]],
    );
    if (labs.length !== chosen.size) throw new Error("Unknown lab.");
    const source = await writeSource();
    for (const lab of labs) {
      const shared = lab.areas.filter((a) => challenge.research_areas.includes(a));
      const { rows: existing } = await client.query<{ id: string }>(
        `SELECT id FROM matches WHERE challenge_id = $1 AND lab_id = $2`,
        [challengeId, lab.id],
      );
      if (existing[0]) {
        await rememberForDemo(client, "match", existing[0].id);
        await client.query(
          `UPDATE matches SET status = 'notified', why_matched = $2 WHERE id = $1 AND status = 'suggested'`,
          [existing[0].id, chosen.get(lab.id)],
        );
      } else {
        await client.query(
          `INSERT INTO matches (challenge_id, lab_id, score, why_matched, shared_areas, source)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [challengeId, lab.id, matchScore(shared.length), chosen.get(lab.id), shared, source],
        );
      }
    }
    await client.query(`DELETE FROM matches WHERE challenge_id = $1 AND status = 'suggested'`, [challengeId]);
    await client.query(`UPDATE challenges SET in_review = false WHERE id = $1`, [challengeId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  refresh();
}

// The status of a match, if it belongs to the signed-in side: one of the signed-in company's
// challenges, or the signed-in lab. Who you are comes from the cookies, never from the browser.
async function ownMatchStatus(role: Role, matchId: string) {
  const { rows } = await pool.query<{ status: MatchStatus }>(
    role === "company"
      ? `SELECT m.status FROM matches m JOIN challenges c ON c.id = m.challenge_id
         WHERE m.id = $1 AND c.company_id = $2`
      : `SELECT m.status FROM matches m WHERE m.id = $1 AND m.lab_id = $2 AND m.status <> 'suggested'`,
    [matchId, role === "company" ? await getCompanyId() : await getLabId()],
  );
  return rows[0]?.status;
}

// The lab says yes to a challenge, which opens the conversation.
export async function expressInterest(matchId: string) {
  if ((await getRole()) !== "researcher") throw new Error("Only the lab can express interest.");
  if ((await ownMatchStatus("researcher", matchId)) !== "notified") return;
  await rememberForDemo(pool, "match", matchId);
  await pool.query(
    `UPDATE matches SET status = 'interested', interested_at = now()
     WHERE id = $1 AND lab_id = $2 AND status = 'notified'`,
    [matchId, await getLabId()],
  );
  refresh();
}

// Either side can message once the conversation is open. `as` is who the page was shown as
// (getIdentity); if the cookies changed since (a switch in another tab of the same browser),
// refuse instead of saving the message under the wrong person.
export async function sendMessage(matchId: string, body: string, as: string): Promise<{ error?: "role" }> {
  const text = cleanText(body);
  if (!text) return {};
  if ((await getIdentity()) !== as) return { error: "role" };
  const role = await getRole();
  const status = await ownMatchStatus(role, matchId);
  if (!status || !isConversationOpen(status)) throw new Error("This conversation isn't open.");
  await pool.query(`INSERT INTO messages (match_id, sender, body, source) VALUES ($1, $2, $3, $4)`, [
    matchId,
    role,
    text,
    await writeSource(),
  ]);
  refresh();
  return {};
}

// Records the invite and posts it into the conversation.
export async function sendIntroInvite(matchId: string, startsAt: string, as: string): Promise<{ error?: "role" }> {
  if ((await getIdentity()) !== as || (await getRole()) !== "company") return { error: "role" };
  if (!isBookable(startsAt, new Date())) throw new Error("That time is no longer available.");
  const status = await ownMatchStatus("company", matchId);
  if (!status || !isConversationOpen(status)) throw new Error("This lab hasn't said yes yet.");
  // One open invite at a time: a new one only when there's none or the lab asked for another time.
  if (callTurn(status, await latestInviteStatus(matchId)) !== "company") return {};

  const client = await pool.connect();
  try {
    const source = await writeSource();
    await client.query("BEGIN");
    await rememberForDemo(client, "match", matchId);
    await client.query(`INSERT INTO intro_invites (match_id, starts_at, source) VALUES ($1, $2, $3)`, [
      matchId,
      startsAt,
      source,
    ]);
    await client.query(`INSERT INTO messages (match_id, sender, body, source) VALUES ($1, 'company', $2, $3)`, [
      matchId,
      `Intro call invite: ${formatSlot(startsAt)} · 30 minutes · Video call`,
      source,
    ]);
    await client.query(`UPDATE matches SET status = 'intro_scheduled' WHERE id = $1`, [matchId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  refresh();
  return {};
}

async function latestInviteStatus(matchId: string) {
  const { rows } = await pool.query<{ status: CallStatus }>(
    `SELECT status FROM intro_invites WHERE match_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [matchId],
  );
  return rows[0]?.status ?? null;
}

// The lab accepts the latest intro-call invite or asks for another time. Only the signed-in
// lab, only its own match, only the latest invite, and only while it's still pending.
export async function respondToInvite(
  inviteId: string,
  response: "accepted" | "declined",
  as: string,
): Promise<{ error?: "role" }> {
  if ((await getIdentity()) !== as || (await getRole()) !== "researcher") return { error: "role" };
  if (response !== "accepted" && response !== "declined") throw new Error("Unknown response.");

  const labId = await getLabId();
  const source = await writeSource();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rowCount: own } = await client.query(
      `SELECT 1 FROM intro_invites i JOIN matches m ON m.id = i.match_id
       WHERE i.id = $1 AND m.lab_id = $2 AND i.status = 'pending'`,
      [inviteId, labId],
    );
    if (own) await rememberForDemo(client, "invite", inviteId);
    const {
      rows: [invite],
    } = await client.query<{ matchId: string; startsAt: Date }>(
      `UPDATE intro_invites i SET status = $2, responded_at = now()
       FROM matches m
       WHERE i.id = $1 AND m.id = i.match_id AND m.lab_id = $3 AND i.status = 'pending'
         AND i.id = (SELECT id FROM intro_invites WHERE match_id = i.match_id ORDER BY created_at DESC LIMIT 1)
       RETURNING i.match_id AS "matchId", i.starts_at AS "startsAt"`,
      [inviteId, response, labId],
    );
    if (invite) {
      await client.query(`INSERT INTO messages (match_id, sender, body, source) VALUES ($1, 'researcher', $2, $3)`, [
        invite.matchId,
        inviteReply(response, invite.startsAt),
        source,
      ]);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  refresh();
  return {};
}

// The lab edits its own profile. Research areas decide which new challenges it's matched to.
export async function updateLabProfile(input: {
  focus: string;
  areas: string[];
  capacity: string;
  engagementTypes: string[];
}) {
  if ((await getRole()) !== "researcher") throw new Error("Only the lab can edit its profile.");
  const focus = cleanText(input.focus);
  const areas = input.areas.map(cleanText).filter(Boolean).slice(0, 10);
  const engagementTypes = input.engagementTypes.map(cleanText).filter(Boolean).slice(0, 10);
  if (!focus || areas.length === 0) throw new Error("Add a research focus and at least one area.");
  await rememberForDemo(pool, "lab", await getLabId());
  await pool.query(`UPDATE labs SET focus = $2, areas = $3, capacity = $4, engagement_types = $5 WHERE id = $1`, [
    await getLabId(),
    focus,
    areas,
    cleanText(input.capacity),
    engagementTypes,
  ]);
  refresh();
}

// The company edits its own profile, which labs see before saying yes (build plan #9b).
export async function updateCompanyProfile(input: {
  about: string;
  website: string;
  stage: string;
  size: string;
  location: string;
  dataSharing: string;
  budget: string;
  engagementTypes: string[];
}) {
  if ((await getRole()) !== "company") throw new Error("Only the company can edit its profile.");
  const about = cleanText(input.about);
  if (!about) throw new Error("Say what the company does.");
  const stage = companyStages.includes(input.stage) ? input.stage : "";
  const types = input.engagementTypes.filter((t) => engagementTypes.includes(t));
  const companyId = await getCompanyId();
  await rememberForDemo(pool, "company", companyId);
  await pool.query(
    `UPDATE companies SET about = $2, website = $3, stage = $4, size = $5, location = $6,
       data_sharing = $7, budget = $8, engagement_types = $9
     WHERE id = $1`,
    [
      companyId,
      about,
      cleanText(input.website),
      stage,
      cleanText(input.size),
      cleanText(input.location),
      cleanText(input.dataSharing),
      cleanText(input.budget),
      types,
    ],
  );
  refresh();
}

// Each side says how the intro call went, once it has ended (build plan #16 part A). Both
// continuing moves the match to scoping; either "not a fit" closes it for both. One answer per side.
export async function recordCallOutcome(
  matchId: string,
  choice: CallChoice,
  reason: string,
  as: string,
): Promise<{ error?: "role" }> {
  if ((await getIdentity()) !== as) return { error: "role" };
  const role = await getRole();
  if (choice !== "continue" && choice !== "not_fit") throw new Error("Unknown answer.");
  const outcome: CallOutcome = { choice, reason: choice === "not_fit" ? reason : "" };
  if (choice === "not_fit" && !notFitReasons.includes(reason)) throw new Error("Pick a reason.");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const {
      rows: [match],
    } = await client.query<{ status: MatchStatus; call: CallStatus | null; starts_at: Date | null }>(
      `SELECT m.status, i.status AS call, i.starts_at
       FROM matches m JOIN challenges c ON c.id = m.challenge_id
       LEFT JOIN LATERAL (SELECT status, starts_at FROM intro_invites WHERE match_id = m.id
         ORDER BY created_at DESC LIMIT 1) i ON true
       WHERE m.id = $1 AND ${role === "company" ? "c.company_id" : "m.lab_id"} = $2
       FOR UPDATE OF m`,
      [matchId, role === "company" ? await getCompanyId() : await getLabId()],
    );
    if (!match) throw new Error("Not your match.");
    if (!canRecordOutcome(match.status, match.call, match.starts_at, new Date())) {
      throw new Error("You can say how the call went once it has ended.");
    }
    const source = await writeSource();
    const { rowCount } = await client.query(
      `INSERT INTO call_outcomes (match_id, side, choice, reason, source) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT DO NOTHING`,
      [matchId, role, outcome.choice, outcome.reason, source],
    );
    if (rowCount) {
      await client.query(`INSERT INTO messages (match_id, sender, body, source) VALUES ($1, $2, $3, $4)`, [
        matchId,
        role,
        outcomeMessage(outcome),
        source,
      ]);
      const { rows } = await client.query<CallOutcome & { side: Role }>(
        `SELECT side, choice, reason FROM call_outcomes WHERE match_id = $1`,
        [matchId],
      );
      const next = statusAfterOutcomes(Object.fromEntries(rows.map(({ side, ...o }) => [side, o])));
      if (next) {
        await rememberForDemo(client, "match", matchId);
        await client.query(`UPDATE matches SET status = $2 WHERE id = $1`, [matchId, next]);
        if (next === "closed") {
          const closer = rows.find((r) => r.choice === "not_fit")!;
          await client.query(
            `UPDATE matches SET closed_by = $2, closed_reason = $3, closed_from = 'intro_scheduled' WHERE id = $1`,
            [matchId, closer.side, closer.reason],
          );
        }
      }
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  refresh();
  return {};
}

// Records a step that leaves no row of its own, for the metrics page (build plan #8).
export async function logEvent(kind: "intake_started") {
  if (kind !== "intake_started") return;
  await pool.query(`INSERT INTO events (kind, source) VALUES ($1, $2)`, [kind, await writeSource()]);
}

// ---- NDA and data details (build plan #16 part B) ----

// Records one side's "I agree" with their name. Only in scoping, once per side.
export async function signNda(matchId: string, name: string, as: string): Promise<{ error?: "role" }> {
  if ((await getIdentity()) !== as) return { error: "role" };
  const role = await getRole();
  const signer = cleanText(name);
  if (!signer) throw new Error("Type your name to sign.");
  if ((await ownMatchStatus(role, matchId)) !== "scoping") throw new Error("The NDA comes after both sides continue.");
  const source = await writeSource();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rowCount } = await client.query(
      `INSERT INTO nda_signatures (match_id, side, name, source) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
      [matchId, role, signer, source],
    );
    if (rowCount) {
      await client.query(`INSERT INTO messages (match_id, sender, body, source) VALUES ($1, $2, $3, $4)`, [
        matchId,
        role,
        signedMessage(signer),
        source,
      ]);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  refresh();
  return {};
}

// The company shares data details with this lab, once both sides signed the NDA.
export async function saveDataDetails(matchId: string, details: DataDetails, as: string): Promise<{ error?: "role" }> {
  if ((await getIdentity()) !== as || (await getRole()) !== "company") return { error: "role" };
  const status = await ownMatchStatus("company", matchId);
  const { rows } = await pool.query<{ side: Role }>(`SELECT side FROM nda_signatures WHERE match_id = $1`, [matchId]);
  const signatures = Object.fromEntries(rows.map((r) => [r.side, { name: "", signedAt: "" }]));
  if (!status || !canShareData(status, signatures))
    throw new Error("Data details unlock once both sides sign the NDA.");
  await rememberForDemo(pool, "match", matchId);
  await pool.query(
    `UPDATE matches SET data_what = $2, data_format = $3, data_size = $4, data_access = $5 WHERE id = $1`,
    [matchId, cleanText(details.what), cleanText(details.format), cleanText(details.size), cleanText(details.access)],
  );
  refresh();
  return {};
}

// ---- The written scope (build plan #16 part C) ----

type Db = Pick<import("pg").PoolClient, "query">;

// The match must be this side's, in scoping, with both NDA signatures.
async function scopeOpen(db: Db, role: Role, matchId: string) {
  const { rows } = await db.query<{ status: MatchStatus; signed: number }>(
    `SELECT m.status, (SELECT count(*) FROM nda_signatures WHERE match_id = m.id)::int AS signed
     FROM matches m JOIN challenges c ON c.id = m.challenge_id
     WHERE m.id = $1 AND ${role === "company" ? "c.company_id" : "m.lab_id"} = $2
     FOR UPDATE OF m`,
    [matchId, role === "company" ? await getCompanyId() : await getLabId()],
  );
  if (!rows[0] || rows[0].status !== "scoping" || rows[0].signed < 2) {
    throw new Error("The scope opens once both sides sign the NDA.");
  }
}

async function inTransaction<T>(work: (client: import("pg").PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// Saves the lab's draft: updates the unsent latest version, or starts the next version.
async function saveDraft(client: Db, matchId: string, fields: ScopeFields, source: string) {
  const f = cleanScope(fields);
  const { rows } = await client.query<{ id: string; version: number; sent_at: Date | null }>(
    `SELECT id, version, sent_at FROM scopes WHERE match_id = $1 ORDER BY version DESC LIMIT 1`,
    [matchId],
  );
  const values = [
    f.approach,
    JSON.stringify(f.milestones),
    f.timeline,
    f.team,
    f.engagement,
    f.data,
    f.ipTerms,
    f.ipNotes,
  ];
  if (rows[0] && !rows[0].sent_at) {
    await client.query(
      `UPDATE scopes SET approach = $2, milestones = $3, timeline = $4, team = $5, engagement = $6, data = $7,
         ip_terms = $8, ip_notes = $9 WHERE id = $1`,
      [rows[0].id, ...values],
    );
    return { id: rows[0].id, version: rows[0].version, fields: f };
  }
  const version = (rows[0]?.version ?? 0) + 1;
  const {
    rows: [created],
  } = await client.query<{ id: string }>(
    `INSERT INTO scopes (match_id, version, approach, milestones, timeline, team, engagement, data, ip_terms,
       ip_notes, source)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
    [matchId, version, ...values, source],
  );
  return { id: created.id, version, fields: f };
}

export async function saveScopeDraft(matchId: string, fields: ScopeFields, as: string): Promise<{ error?: "role" }> {
  if ((await getIdentity()) !== as || (await getRole()) !== "researcher") return { error: "role" };
  const source = await writeSource();
  await inTransaction(async (client) => {
    await scopeOpen(client, "researcher", matchId);
    await saveDraft(client, matchId, fields, source);
  });
  refresh();
  return {};
}

// Saves and sends the lab's draft to the company as the next version.
export async function sendScope(matchId: string, fields: ScopeFields, as: string): Promise<{ error?: "role" }> {
  if ((await getIdentity()) !== as || (await getRole()) !== "researcher") return { error: "role" };
  if (sendProblems(cleanScope(fields)).length) throw new Error("The scope isn't ready to send.");
  const source = await writeSource();
  await inTransaction(async (client) => {
    await scopeOpen(client, "researcher", matchId);
    const draft = await saveDraft(client, matchId, fields, source);
    await client.query(`UPDATE scopes SET sent_at = now() WHERE id = $1`, [draft.id]);
    await client.query(`INSERT INTO messages (match_id, sender, body, source) VALUES ($1, 'researcher', $2, $3)`, [
      matchId,
      scopeSentMessage(draft.version),
      source,
    ]);
  });
  refresh();
  return {};
}

// The company comments on one section of the latest sent version.
export async function commentOnScope(
  matchId: string,
  section: ScopeSection,
  body: string,
  as: string,
): Promise<{ error?: "role" }> {
  if ((await getIdentity()) !== as || (await getRole()) !== "company") return { error: "role" };
  const text = cleanText(body);
  if (!text || !scopeSections.some((s) => s.key === section)) throw new Error("Write a comment on a section.");
  const source = await writeSource();
  await inTransaction(async (client) => {
    await scopeOpen(client, "company", matchId);
    const { rows } = await client.query<{ id: string }>(
      `SELECT id FROM scopes WHERE match_id = $1 AND sent_at IS NOT NULL ORDER BY version DESC LIMIT 1`,
      [matchId],
    );
    if (!rows[0]) throw new Error("No scope has been sent yet.");
    await client.query(
      `INSERT INTO scope_comments (scope_id, section, side, body, source) VALUES ($1, $2, 'company', $3, $4)`,
      [rows[0].id, section, text, source],
    );
  });
  refresh();
  return {};
}

// Accepts a version. Only the latest sent version counts; when both sides accepted it, the
// match becomes a project.
export async function acceptScope(matchId: string, version: number, as: string): Promise<{ error?: "role" }> {
  if ((await getIdentity()) !== as) return { error: "role" };
  const role = await getRole();
  const source = await writeSource();
  await inTransaction(async (client) => {
    await scopeOpen(client, role, matchId);
    const { rows } = await client.query<{ id: string; version: number }>(
      `SELECT id, version FROM scopes WHERE match_id = $1 AND sent_at IS NOT NULL ORDER BY version DESC LIMIT 1`,
      [matchId],
    );
    if (!rows[0] || rows[0].version !== version) throw new Error("Only the latest version can be accepted.");
    if (role === "researcher") {
      const { rowCount: companyAccepted } = await client.query(
        `SELECT 1 FROM scope_acceptances WHERE scope_id = $1 AND side = 'company'`,
        [rows[0].id],
      );
      if (!companyAccepted) throw new Error("The company accepts the lab's version first.");
    }
    const { rowCount } = await client.query(
      `INSERT INTO scope_acceptances (scope_id, side, source) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [rows[0].id, role, source],
    );
    if (!rowCount) return;
    await client.query(`INSERT INTO messages (match_id, sender, body, source) VALUES ($1, $2, $3, $4)`, [
      matchId,
      role,
      scopeAcceptedMessage(version),
      source,
    ]);
    const { rows: sides } = await client.query<{ side: Role }>(
      `SELECT side FROM scope_acceptances WHERE scope_id = $1`,
      [rows[0].id],
    );
    if (sides.length === 2) {
      await rememberForDemo(client, "match", matchId);
      await client.query(`UPDATE matches SET status = 'project', project_started_at = now() WHERE id = $1`, [matchId]);
      // The accepted version's milestones become the project's checklist (build plan #16 part D).
      await client.query(
        `INSERT INTO milestones (match_id, position, title, due, deliverable, source)
         SELECT $1, m.ord, m.value->>'title', coalesce(m.value->>'due', ''), coalesce(m.value->>'deliverable', ''), $3
         FROM scopes s, jsonb_array_elements(s.milestones) WITH ORDINALITY AS m(value, ord)
         WHERE s.id = $2`,
        [matchId, rows[0].id, source],
      );
    }
  });
  refresh();
  return {};
}

// ---- The project (build plan #16 part D) ----

// Locks one milestone of a match that belongs to this side and is a running project.
async function lockMilestone(client: Db, role: Role, matchId: string, milestoneId: string) {
  const { rows } = await client.query<{ status: MatchStatus; title: string; delivered: boolean; confirmed: boolean }>(
    `SELECT m.status, x.title, x.delivered_at IS NOT NULL AS delivered, x.confirmed_at IS NOT NULL AS confirmed
     FROM milestones x JOIN matches m ON m.id = x.match_id JOIN challenges c ON c.id = m.challenge_id
     WHERE x.id = $1 AND m.id = $2 AND ${role === "company" ? "c.company_id" : "m.lab_id"} = $3
     FOR UPDATE OF x, m`,
    [milestoneId, matchId, role === "company" ? await getCompanyId() : await getLabId()],
  );
  if (!rows[0] || rows[0].status !== "project") throw new Error("That milestone isn't part of a running project.");
  return rows[0];
}

const postMessage = (client: Db, matchId: string, sender: Role, body: string, source: string) =>
  client.query(`INSERT INTO messages (match_id, sender, body, source) VALUES ($1, $2, $3, $4)`, [
    matchId,
    sender,
    body,
    source,
  ]);

// The lab marks a milestone delivered, with a note or link.
export async function markMilestoneDelivered(
  matchId: string,
  milestoneId: string,
  note: string,
  as: string,
): Promise<{ error?: "role" }> {
  if ((await getIdentity()) !== as || (await getRole()) !== "researcher") return { error: "role" };
  const source = await writeSource();
  await inTransaction(async (client) => {
    const m = await lockMilestone(client, "researcher", matchId, milestoneId);
    if (m.delivered) return;
    await rememberForDemo(client, "milestone", milestoneId);
    await client.query(`UPDATE milestones SET delivered_at = now(), note = $2 WHERE id = $1`, [
      milestoneId,
      cleanText(note),
    ]);
    await postMessage(client, matchId, "researcher", deliveredMessage(m.title), source);
  });
  refresh();
  return {};
}

// The company confirms a delivered milestone, or asks for changes (which reopens it). Confirming
// the last one completes the project.
export async function reviewMilestone(
  matchId: string,
  milestoneId: string,
  decision: { confirm: true } | { confirm: false; note: string },
  as: string,
): Promise<{ error?: "role" }> {
  if ((await getIdentity()) !== as || (await getRole()) !== "company") return { error: "role" };
  const note = decision.confirm ? "" : cleanText(decision.note);
  if (!decision.confirm && !note) throw new Error("Say what needs to change.");
  const source = await writeSource();
  await inTransaction(async (client) => {
    const m = await lockMilestone(client, "company", matchId, milestoneId);
    if (!m.delivered || m.confirmed) return;
    await rememberForDemo(client, "milestone", milestoneId);
    if (!decision.confirm) {
      await client.query(`UPDATE milestones SET delivered_at = NULL, change_request = $2 WHERE id = $1`, [
        milestoneId,
        note,
      ]);
      await postMessage(client, matchId, "company", changesMessage(m.title, note), source);
      return;
    }
    await client.query(`UPDATE milestones SET confirmed_at = now(), change_request = '' WHERE id = $1`, [milestoneId]);
    await postMessage(client, matchId, "company", confirmedMessage(m.title), source);
    const { rows } = await client.query<{ open: number }>(
      `SELECT count(*)::int AS open FROM milestones WHERE match_id = $1 AND confirmed_at IS NULL`,
      [matchId],
    );
    if (rows[0].open === 0) {
      await rememberForDemo(client, "match", matchId);
      await client.query(`UPDATE matches SET status = 'completed' WHERE id = $1`, [matchId]);
      await postMessage(client, matchId, "company", completedMessage, source);
    }
  });
  refresh();
  return {};
}

// Each side leaves one short review once the project is completed.
export async function leaveReview(
  matchId: string,
  rating: number,
  body: string,
  as: string,
): Promise<{ error?: "role" }> {
  if ((await getIdentity()) !== as) return { error: "role" };
  const role = await getRole();
  if (!Number.isInteger(rating) || rating < 1 || rating > MAX_RATING) throw new Error("Pick 1 to 5 stars.");
  if ((await ownMatchStatus(role, matchId)) !== "completed")
    throw new Error("Reviews open when the project completes.");
  await pool.query(
    `INSERT INTO reviews (match_id, side, rating, body, source) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
    [matchId, role, rating, cleanText(body), await writeSource()],
  );
  refresh();
  return {};
}

// Either side ends an open match with a reason (build plan #16). The chat goes read-only for both.
export async function endMatch(matchId: string, reason: string, as: string): Promise<{ error?: "role" }> {
  if ((await getIdentity()) !== as) return { error: "role" };
  const role = await getRole();
  if (!notFitReasons.includes(reason)) throw new Error("Pick a reason.");
  const source = await writeSource();
  await inTransaction(async (client) => {
    const { rows } = await client.query<{ status: MatchStatus }>(
      `SELECT m.status FROM matches m JOIN challenges c ON c.id = m.challenge_id
       WHERE m.id = $1 AND ${role === "company" ? "c.company_id" : "m.lab_id"} = $2 AND m.status <> 'suggested'
       FOR UPDATE OF m`,
      [matchId, role === "company" ? await getCompanyId() : await getLabId()],
    );
    if (!rows[0] || !canEndMatch(rows[0].status)) throw new Error("This match can't be ended now.");
    await rememberForDemo(client, "match", matchId);
    await client.query(
      `UPDATE matches SET status = 'closed', closed_by = $2, closed_reason = $3, closed_from = $4 WHERE id = $1`,
      [matchId, role, reason, rows[0].status],
    );
    await postMessage(client, matchId, role, endedMessage(reason), source);
  });
  refresh();
  return {};
}
