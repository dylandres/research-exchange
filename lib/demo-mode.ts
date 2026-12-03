import type { PoolClient } from "pg";
import { pool } from "@/lib/db";
import { isDemo } from "@/lib/role";

// Demo mode (build plan #4). While the rx-demo cookie is on:
// - new rows are tagged source = 'demo';
// - the first change to an existing match, invite, milestone, lab or company profile saves its old values
//   in demo_undo.
// resetDemo() then deletes the demo rows and restores the saved values, so real activity on
// the same database is left alone (except a row both a tester and the demo changed).

type Db = Pick<PoolClient, "query">;

export async function writeSource() {
  return (await isDemo()) ? "demo" : "live";
}

const snapshots = {
  match: `SELECT 'match', id, jsonb_build_object('status', status, 'interested_at', interested_at,
            'data_what', data_what, 'data_format', data_format, 'data_size', data_size, 'data_access', data_access,
            'project_started_at', project_started_at, 'closed_by', closed_by,
            'closed_reason', closed_reason, 'closed_from', closed_from)
          FROM matches WHERE id = $1`,
  invite: `SELECT 'invite', id, jsonb_build_object('status', status, 'responded_at', responded_at)
           FROM intro_invites WHERE id = $1`,
  lab: `SELECT 'lab', id, jsonb_build_object('focus', focus, 'areas', areas, 'capacity', capacity,
          'engagement_types', engagement_types)
        FROM labs WHERE id = $1`,
  company: `SELECT 'company', id, jsonb_build_object('about', about, 'website', website, 'stage', stage, 'size', size,
              'location', location, 'data_sharing', data_sharing, 'budget', budget, 'engagement_types', engagement_types)
            FROM companies WHERE id = $1`,
  milestone: `SELECT 'milestone', id, jsonb_build_object('delivered_at', delivered_at, 'note', note,
                'change_request', change_request, 'confirmed_at', confirmed_at)
              FROM milestones WHERE id = $1`,
};

// Call before changing an existing row. Keeps the first snapshot, so a reset goes all the way back.
export async function rememberForDemo(db: Db, kind: keyof typeof snapshots, rowId: string) {
  if (!(await isDemo())) return;
  await db.query(`INSERT INTO demo_undo (kind, row_id, prev) ${snapshots[kind]} ON CONFLICT DO NOTHING`, [rowId]);
}

export async function resetDemoData() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`UPDATE matches m SET status = u.prev->>'status',
        interested_at = (u.prev->>'interested_at')::timestamptz,
        data_what = coalesce(u.prev->>'data_what', ''), data_format = coalesce(u.prev->>'data_format', ''),
        data_size = coalesce(u.prev->>'data_size', ''), data_access = coalesce(u.prev->>'data_access', ''),
        project_started_at = (u.prev->>'project_started_at')::timestamptz,
        closed_by = u.prev->>'closed_by', closed_reason = coalesce(u.prev->>'closed_reason', ''),
        closed_from = u.prev->>'closed_from'
      FROM demo_undo u WHERE u.kind = 'match' AND u.row_id = m.id`);
    await client.query(`UPDATE intro_invites i SET status = u.prev->>'status',
        responded_at = (u.prev->>'responded_at')::timestamptz
      FROM demo_undo u WHERE u.kind = 'invite' AND u.row_id = i.id`);
    await client.query(`UPDATE labs l SET focus = u.prev->>'focus',
        areas = ARRAY(SELECT jsonb_array_elements_text(u.prev->'areas')),
        capacity = u.prev->>'capacity',
        engagement_types = ARRAY(SELECT jsonb_array_elements_text(u.prev->'engagement_types'))
      FROM demo_undo u WHERE u.kind = 'lab' AND u.row_id = l.id`);
    await client.query(`UPDATE companies c SET about = u.prev->>'about', website = u.prev->>'website',
        stage = u.prev->>'stage', size = u.prev->>'size', location = u.prev->>'location',
        data_sharing = u.prev->>'data_sharing', budget = u.prev->>'budget',
        engagement_types = ARRAY(SELECT jsonb_array_elements_text(u.prev->'engagement_types'))
      FROM demo_undo u WHERE u.kind = 'company' AND u.row_id = c.id`);
    await client.query(`UPDATE milestones x SET delivered_at = (u.prev->>'delivered_at')::timestamptz,
        note = u.prev->>'note', change_request = u.prev->>'change_request',
        confirmed_at = (u.prev->>'confirmed_at')::timestamptz
      FROM demo_undo u WHERE u.kind = 'milestone' AND u.row_id = x.id`);
    await client.query(`DELETE FROM messages WHERE source = 'demo'`);
    await client.query(`DELETE FROM call_outcomes WHERE source = 'demo'`);
    await client.query(`DELETE FROM nda_signatures WHERE source = 'demo'`);
    await client.query(`DELETE FROM reviews WHERE source = 'demo'`);
    await client.query(`DELETE FROM milestones WHERE source = 'demo'`);
    await client.query(`DELETE FROM scope_acceptances WHERE source = 'demo'`);
    await client.query(`DELETE FROM scope_comments WHERE source = 'demo'`);
    await client.query(`DELETE FROM scopes WHERE source = 'demo'`);
    await client.query(`DELETE FROM intro_invites WHERE source = 'demo'`);
    // Deleting a demo challenge also deletes its matches, messages and invites (ON DELETE CASCADE).
    await client.query(`DELETE FROM challenges WHERE source = 'demo'`);
    await client.query(`DELETE FROM demo_undo`);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
