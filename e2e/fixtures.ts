import { execFileSync } from "node:child_process";
import { test as base, expect, type Page } from "@playwright/test";
import pg from "pg";

// Every test starts from the seed data: the "test" Neon branch is reset before each one.
function resetDatabase() {
  execFileSync(process.execPath, ["scripts/db-setup.ts", "--reset"], {
    env: { ...process.env, DATABASE_URL_UNPOOLED: process.env.TEST_DATABASE_URL_UNPOOLED },
    stdio: "pipe",
  });
}

// Read-only checks against the test database, to assert what was actually saved.
async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []) {
  const client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
  await client.connect();
  try {
    return (await client.query(text, params)).rows as T[];
  } finally {
    await client.end();
  }
}

export const test = base.extend<{ db: { sql: typeof sql } }>({
  db: [
    async ({}, use) => {
      resetDatabase();
      await use({ sql });
    },
    { auto: true },
  ],
});

export { expect };

// Sign in as a demo role by setting the cookie the role switcher sets.
export async function asRole(page: Page, role: "company" | "researcher") {
  await page.context().addCookies([{ name: "rx-role", value: role, url: "http://localhost:3100" }]);
}

export const matchesBadge = (page: Page) =>
  page.getByRole("link", { name: /Matches/ }).locator("span.rounded-full");
