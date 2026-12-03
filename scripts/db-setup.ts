// Creates the tables and loads the demo data from lib/demo-data.ts.
//
//   npm run db:setup   create tables, add any missing demo rows (keeps everything else)
//   npm run db:reset   delete ALL rows, then load the demo data again
//
// Uses DATABASE_URL_UNPOOLED from .env.local (schema changes need a direct connection).
// Needs Node 22.18 or later, which runs TypeScript files directly.

import { readFileSync } from "node:fs";
import pg from "pg";
import {
  challenges,
  companies,
  companyProfiles,
  intakeExamples,
  labs,
  matches,
  messages,
  seedPipeline,
} from "../lib/demo-data.ts";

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
  // The seed matches further along the path (see seedPipeline). Their rows are only added once:
  // ON CONFLICT DO NOTHING, and the match columns only while still empty.
  const daysAgo = (n: number, hour = 14) => {
    const d = new Date(Date.now() - n * 24 * 60 * 60_000);
    d.setUTCHours(hour + 5, 0, 0, 0); // about that hour in New York
    return d;
  };
  // Only for matches still in their seeded step, so an older database whose m8 or m10 moved on
  // (or never got there) isn't given a call or project that contradicts it.
  const { rows: ready } = await client.query<{ id: string }>(
    `SELECT id FROM matches WHERE (id = 'm8' AND status = 'intro_scheduled') OR (id = 'm10' AND status = 'project')`,
  );
  const inStep = new Set(ready.map((r) => r.id));
  const p = {
    ...seedPipeline,
    invites: seedPipeline.invites.filter((i) => inStep.has(i.matchId)),
    callOutcomes: seedPipeline.callOutcomes.filter((o) => inStep.has(o.matchId)),
    ndaSignatures: seedPipeline.ndaSignatures.filter((n) => inStep.has(n.matchId)),
  };
  for (const inv of p.invites) {
    await insert("intro_invites", {
      id: inv.id,
      match_id: inv.matchId,
      starts_at: daysAgo(inv.daysAgo),
      created_at: daysAgo(inv.daysAgo + 3),
      status: "accepted",
      responded_at: daysAgo(inv.daysAgo + 2),
      source: "seed",
    });
  }
  for (const o of p.callOutcomes) {
    await insert("call_outcomes", {
      match_id: o.matchId,
      side: o.side,
      choice: "continue",
      source: "seed",
      created_at: daysAgo(o.daysAgo, 16),
    });
  }
  for (const n of p.ndaSignatures) {
    await insert("nda_signatures", {
      match_id: n.matchId,
      side: n.side,
      name: n.name,
      source: "seed",
      signed_at: daysAgo(n.daysAgo),
    });
  }
  if (inStep.has(p.scope.matchId)) {
    const d = p.dataDetails;
    await client.query(
      `UPDATE matches SET data_what = $2, data_format = $3, data_size = $4, data_access = $5
       WHERE id = $1 AND data_what = ''`,
      [d.matchId, d.what, d.format, d.size, d.access],
    );
    const s = p.scope;
    await insert("scopes", {
      id: s.id,
      match_id: s.matchId,
      version: 1,
      approach: s.approach,
      milestones: JSON.stringify(p.milestones.map(({ title, due, deliverable }) => ({ title, due, deliverable }))),
      timeline: s.timeline,
      team: s.team,
      engagement: s.engagement,
      data: s.data,
      ip_terms: s.ipTerms,
      sent_at: daysAgo(s.daysAgo),
      source: "seed",
    });
    for (const side of ["company", "researcher"]) {
      await insert("scope_acceptances", {
        scope_id: s.id,
        side,
        source: "seed",
        accepted_at: daysAgo(p.projectStartedDaysAgo),
      });
    }
    await client.query(`UPDATE matches SET project_started_at = $2 WHERE id = $1 AND project_started_at IS NULL`, [
      s.matchId,
      daysAgo(p.projectStartedDaysAgo, 9),
    ]);
    for (const [i, m] of p.milestones.entries()) {
      await insert("milestones", {
        id: `${s.matchId}-milestone-${i + 1}`,
        match_id: s.matchId,
        position: i + 1,
        title: m.title,
        due: m.due,
        deliverable: m.deliverable,
        delivered_at: m.deliveredDaysAgo === null ? null : daysAgo(m.deliveredDaysAgo, 10),
        note: m.note,
        confirmed_at: m.confirmedDaysAgo === null ? null : daysAgo(m.confirmedDaysAgo),
        source: "seed",
      });
    }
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
