"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { pool } from "@/lib/db";
import { DEMO_COMPANY_ID } from "@/lib/data";
import type { Lab } from "@/lib/demo-data";
import { formatSlot } from "@/lib/format";
import { ROLE_COOKIE, roleHome } from "@/lib/role";

export async function setRole(formData: FormData) {
  const role = formData.get("role") === "researcher" ? "researcher" : "company";
  (await cookies()).set(ROLE_COOKIE, role, { maxAge: 60 * 60 * 24 * 365 });
  redirect(roleHome[role]);
}

const MAX_LENGTH = 500;
const clean = (value: string) => value.trim().slice(0, MAX_LENGTH);
// "- First\n- Second" -> ["First", "Second"]
const toLines = (value: string) =>
  clean(value)
    .split("\n")
    .map((line) => line.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean);

// Saves a company's challenge and notifies every lab that shares a research area.
// Matching is a simple area overlap for now; the team still matches by hand.
export async function submitChallenge(input: {
  problem: string;
  goal: string;
  researchAreas: string[];
  constraints: string;
}): Promise<{ labs: Lab[] }> {
  const title = clean(input.problem);
  const goal = toLines(input.goal);
  const areas = input.researchAreas.map(clean).filter(Boolean).slice(0, 10);
  if (!title || goal.length === 0 || areas.length === 0) {
    throw new Error("Problem statement, goal and at least one research area are required.");
  }
  const constraints = toLines(input.constraints);

  const { rows: labs } = await pool.query<Lab>(
    `SELECT id, name, lead, lead_title AS "leadTitle", institution, areas, focus, capacity,
       engagement_types AS "engagementTypes", relevant_work AS "relevantWork",
       data_handling AS "dataHandling", response_time AS "responseTime"
     FROM labs ORDER BY id`,
  );
  const matched = labs
    .map((lab) => ({ lab, shared: lab.areas.filter((a) => areas.includes(a)) }))
    .filter((m) => m.shared.length > 0)
    .sort((a, b) => b.shared.length - a.shared.length);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const {
      rows: [challenge],
    } = await client.query<{ id: string }>(
      `INSERT INTO challenges (company_id, title, engagement_type, goal, research_areas, tags,
         constraints, duration, details)
       VALUES ($1, $2, 'Pilot Project', $3, $4, $4, $5, $6, $7)
       RETURNING id`,
      [DEMO_COMPANY_ID, title, goal, areas, constraints, constraints[0] ?? "", constraints.slice(0, 3)],
    );
    for (const { lab, shared } of matched) {
      await client.query(
        `INSERT INTO matches (challenge_id, lab_id, score, why_matched, shared_areas)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          challenge.id,
          lab.id,
          Math.min(95, 70 + 10 * shared.length),
          `Shares your work in ${shared.join(" and ")}.`,
          shared,
        ],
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
  return { labs: matched.map((m) => m.lab) };
}

export async function expressInterest(matchId: string) {
  await pool.query(
    `UPDATE matches SET status = 'interested', interested_at = now()
     WHERE id = $1 AND status = 'notified'`,
    [matchId],
  );
  refresh();
}

export async function sendMessage(matchId: string, body: string) {
  const text = clean(body);
  if (!text) return;
  await pool.query(`INSERT INTO messages (match_id, sender, body) VALUES ($1, 'company', $2)`, [
    matchId,
    text,
  ]);
  refresh();
}

// Records the invite and posts it into the conversation.
export async function sendIntroInvite(matchId: string, startsAt: string) {
  const { rowCount } = await pool.query(
    `SELECT 1 FROM intro_call_slots WHERE starts_at = $1`,
    [startsAt],
  );
  if (!rowCount) throw new Error("That time is no longer available.");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`INSERT INTO intro_invites (match_id, starts_at) VALUES ($1, $2)`, [
      matchId,
      startsAt,
    ]);
    await client.query(
      `INSERT INTO messages (match_id, sender, body) VALUES ($1, 'company', $2)`,
      [matchId, `Intro call invite: ${formatSlot(startsAt)} · 30 minutes · Video call`],
    );
    await client.query(`UPDATE matches SET status = 'intro_scheduled' WHERE id = $1`, [matchId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  refresh();
}
