import type { Page } from "@playwright/test";
import { asRole, expect, test } from "./fixtures";

// New Dec 3 (build plan #16): either side can end an open match with a reason, before or after
// the call, in scoping or during a project. The chat goes read-only for both.

async function end(page: Page, reason: string) {
  await expect(async () => {
    await page.getByRole("button", { name: "End this match" }).click({ timeout: 1_000 });
    await expect(page.getByLabel("Why are you ending it?")).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await expect(page.getByRole("button", { name: "End Match" })).toBeDisabled();
  await page.getByLabel("Why are you ending it?").selectOption(reason);
  await page.getByRole("button", { name: "End Match" }).click();
}

const closedCard = (page: Page) =>
  page.locator("section").filter({ has: page.getByRole("heading", { name: "Match closed" }) });

test("the lab ends a match in scoping; both see it closed on Scoping", async ({ page, browser, db }) => {
  await db.sql(`UPDATE matches SET status = 'scoping' WHERE id = 'm1'`);
  const lab = await browser.newContext();
  const labPage = await lab.newPage();
  await asRole(labPage, "researcher");
  await labPage.goto("/matches/m1");
  await end(labPage, "Data access");
  await expect(closedCard(labPage).getByRole("status")).toHaveText(
    "You ended the match (Data access). This match is closed for both sides.",
  );
  await expect(labPage.getByText("This match is closed, so the conversation is read-only.")).toBeVisible();
  await expect(labPage.getByRole("region", { name: "NDA" })).toHaveCount(0);

  await page.goto("/matches/m1");
  await expect(closedCard(page).getByRole("status")).toHaveText(
    "Dr. Morgan ended the match (Data access). This match is closed for both sides.",
  );
  await expect(page.getByText("I'm ending this match (Data access). Thank you for your time.")).toBeVisible();
  await expect(page.getByRole("list", { name: "Progress" }).locator('[aria-current="step"]')).toContainText("Scoping");
  await expect(page.getByRole("button", { name: "End this match" })).toHaveCount(0);

  expect(await db.sql(`SELECT status, closed_by, closed_reason, closed_from FROM matches WHERE id = 'm1'`)).toEqual([
    { status: "closed", closed_by: "researcher", closed_reason: "Data access", closed_from: "scoping" },
  ]);
  await lab.close();
});

test("the company can end a match before the call", async ({ page, db }) => {
  await page.goto("/matches/m1");
  await end(page, "Timing");
  await expect(closedCard(page).getByRole("status")).toContainText("You ended the match (Timing)");
  await page.goto("/matches");
  await expect(page.getByRole("link").filter({ hasText: "Applied AI Lab" })).toContainText("Closed");
  expect(await db.sql(`SELECT closed_from FROM matches WHERE id = 'm1'`)).toEqual([{ closed_from: "interested" }]);
});

test("a running project can be ended too, and another lab can't end it", async ({ page, db }) => {
  await asRole(page, "researcher", "nyu-med-imaging");
  await page.goto("/matches/m10");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("button", { name: "End this match" })).toHaveCount(0);

  await asRole(page, "company", "clause");
  await page.goto("/matches/m10");
  await end(page, "Budget");
  await expect(closedCard(page).getByRole("status")).toContainText("You ended the match (Budget)");
  expect(await db.sql(`SELECT status, closed_from FROM matches WHERE id = 'm10'`)).toEqual([
    { status: "closed", closed_from: "project" },
  ]);
});

test("there's nothing to end before the lab says yes", async ({ page }) => {
  await page.goto("/matches/m2");
  await expect(page.getByRole("heading", { name: "NYU Medical Imaging Lab" })).toBeVisible();
  await expect(page.getByRole("button", { name: "End this match" })).toHaveCount(0);
});
