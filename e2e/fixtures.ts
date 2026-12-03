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

// Sign in as a demo role, and optionally as a specific company or lab, by setting the
// cookies the role switcher and account menu set.
export async function asRole(page: Page, role: "company" | "researcher", account?: string) {
  const url = "http://localhost:3100";
  await page.context().addCookies([
    { name: "rx-role", value: role, url },
    ...(account ? [{ name: role === "company" ? "rx-company" : "rx-lab", value: account, url }] : []),
  ]);
}

// The count on a sidebar link, e.g. navBadge(page, "New Matches").
export const navBadge = (page: Page, label: string) =>
  page.getByRole("navigation").filter({ visible: true }).getByRole("link", { name: label }).locator("span.rounded-full");

// Changed Dec 3 (#5): the Submit form has three steps. Steps through them with the prefilled
// answers and submits.
export async function submitIntake(page: Page) {
  await page.getByRole("button", { name: "Next: Resources" }).click();
  await page.getByRole("button", { name: "Next: Scope" }).click();
  await page.getByRole("button", { name: "Submit Challenge" }).click();
}
