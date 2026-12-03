// Creates the tables and loads the demo data from lib/demo-data.ts.
//
//   npm run db:setup   create tables, add any missing demo rows (keeps everything else)
//   npm run db:reset   delete ALL rows, then load the demo data again
//
// Uses DATABASE_URL_UNPOOLED from .env.local (schema changes need a direct connection).
// Needs Node 22.18 or later, which runs TypeScript files directly.

import { readFileSync } from "node:fs";
import pg from "pg";
import { challenges, companies, companyProfiles, intakeExamples, labs, matches, messages } from "../lib/demo-data.ts";

const reset = process.argv.includes("--reset");
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.error("Set DATABASE_URL_UNPOOLED (or DATABASE_URL) in .env.local first.");
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });
await client.connect();

try {
  await client.query("BEGIN");
  await client.query(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));

  if (reset) {
    await client.query(
      "TRUNCATE reviews, milestones, scope_acceptances, scope_comments, scopes, nda_signatures, events, call_outcomes, intro_invites, messages, matches, challenges, labs, companies, intro_call_slots, demo_undo, settings",
    );
  }

  const insert = (table: string, row: Record<string, unknown>) => {
    const cols = Object.keys(row);
    return client.query(
      `INSERT INTO ${table} (${cols.join(", ")})
       VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")})
       ON CONFLICT DO NOTHING`,
      Object.values(row),
    );
  };

  for (const c of companies) {
    await insert("companies", c);
    // Fill the profile only if it's empty, so edits made in the app are kept.
    const p = companyProfiles[c.id];
    await client.query(
      `UPDATE companies SET about = $2, website = $3, stage = $4, size = $5, location = $6,
         data_sharing = $7, budget = $8, engagement_types = $9, past_collaborations = $10
       WHERE id = $1 AND about = ''`,
      [
        c.id,
        p.about,
        p.website,
        p.stage,
        p.size,
        p.location,
        p.dataSharing,
        p.budget,
        p.engagementTypes,
        p.pastCollaborations,
      ],
    );
  }
  for (const l of labs) {
    await insert("labs", {
      id: l.id,
      name: l.name,
      lead: l.lead,
      lead_title: l.leadTitle,
      institution: l.institution,
      areas: l.areas,
      focus: l.focus,
      capacity: l.capacity,
      engagement_types: l.engagementTypes,
      relevant_work: l.relevantWork,
      data_handling: l.dataHandling,
      response_time: l.responseTime,
    });
  }
  for (const [i, c] of challenges.entries()) {
    await insert("challenges", {
      id: c.id,
      company_id: c.companyId,
      title: c.title,
      engagement_type: c.engagementType,
      goal: c.goal,
      research_areas: c.researchAreas,
      tags: c.tags,
      constraints: c.constraints,
      duration: c.duration,
      details: c.details,
      // Keep the demo challenges in their listed order.
      created_at: new Date(Date.UTC(2026, 10, 10 - i)),
    });
    // The intake answers, only if missing, so existing databases get them too.
    const a = intakeExamples[c.id];
    await client.query(
      `UPDATE challenges SET why_important = $2, tried = $3, blockers = $4, shareable_resources = $5,
         not_shared = $6, confidentiality = $7, duration_bucket = $8, hours_per_week = $9
       WHERE id = $1 AND why_important = ''`,
      [c.id, a.whyImportant, a.tried, a.blockers, a.resources, a.notShared, a.confidentiality, a.duration, a.hours],
    );
  }
  for (const m of matches) {
    const firstMessage = messages.find((msg) => msg.matchId === m.id);
    await insert("matches", {
      id: m.id,
      challenge_id: m.challengeId,
      lab_id: m.labId,
      score: m.score,
      status: m.status,
      why_matched: m.whyMatched,
      shared_areas: m.sharedAreas,
      interested_at: m.status === "notified" ? null : (firstMessage?.sentAt ?? new Date()),
    });
  }
  for (const msg of messages) {
    await insert("messages", {
      id: msg.id,
      match_id: msg.matchId,
      sender: msg.from,
      body: msg.body,
      sent_at: msg.sentAt,
    });
  }
  // Seed rows are tagged 'seed', so the metrics page counts only real activity ('live').
  await client.query(`UPDATE challenges SET source = 'seed' WHERE id = ANY($1) AND source = 'live'`, [
    challenges.map((c) => c.id),
  ]);
  await client.query(`UPDATE matches SET source = 'seed' WHERE id = ANY($1) AND source = 'live'`, [
    matches.map((m) => m.id),
  ]);
  await client.query(`UPDATE messages SET source = 'seed' WHERE id = ANY($1) AND source = 'live'`, [
    messages.map((m) => m.id),
  ]);

  await client.query("COMMIT");

  const { rows } = await client.query(`
    SELECT (SELECT count(*) FROM companies) AS companies, (SELECT count(*) FROM labs) AS labs,
           (SELECT count(*) FROM challenges) AS challenges, (SELECT count(*) FROM matches) AS matches,
           (SELECT count(*) FROM messages) AS messages, (SELECT count(*) FROM intro_invites) AS invites`);
  console.log(reset ? "Reset done." : "Setup done.", rows[0]);
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
