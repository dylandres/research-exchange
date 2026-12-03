import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";

// One pool per server instance, reused across requests (and across hot reloads in dev).
const globalForDb = globalThis as unknown as { pool?: Pool };

export const pool =
  globalForDb.pool ?? new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

if (!globalForDb.pool) {
  globalForDb.pool = pool;
  // Lets Vercel close idle connections before it suspends the function.
  attachDatabasePool(pool);
}
