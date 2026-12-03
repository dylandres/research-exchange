import type { Page } from "@playwright/test";
import { asRole, expect, navBadge, test } from "./fixtures";

type Db = { sql: (text: string, params?: unknown[]) => Promise<unknown[]> };

// New Dec 3 (build plan #16 part A): after the intro call, each side says how it went. Both
// continuing moves the match to Scoping; either "not a fit" closes it for both.

// Dr. Morgan's lab said yes to Meridian's challenge (m1); book a call that has already ended.
async function callEnded(db: Db, hoursAgo = 2) {
  await db.sql(`UPDATE matches SET status = 'intro_scheduled' WHERE id = 'm1'`);
  await db.sql(
    `INSERT INTO intro_invites (match_id, starts_at, status) VALUES ('m1', now() - make_interval(hours => $1), 'accepted')`,
    [hoursAgo],
  );
}

const afterCall = (page: Page) =>
  page.locator("section").filter({ has: page.getByRole("heading", { name: "After the intro call" }) });

test("doesn't ask until the call has ended", async ({ page, db }) => {
  await db.sql(`UPDATE matches SET status = 'intro_scheduled' WHERE id = 'm1'`);
  await db.sql(
    `INSERT INTO intro_invites (match_id, starts_at, status) VALUES ('m1', now() + interval '1 day', 'accepted')`,
  );
  await page.goto("/matches/m1");
  await expect(page.getByText("Intro call booked:")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue to scoping" })).toHaveCount(0);
});

test("both sides continue and the match moves to scoping", async ({ page, browser, db }) => {
  await callEnded(db);
  await page.goto("/matches/m1");
  await expect(navBadge(page, "My Challenges")).toHaveText("1");
  await afterCall(page).getByRole("button", { name: "Continue to scoping" }).click();
  await expect(afterCall(page).getByRole("status")).toHaveText("You chose to continue. Waiting for Dr. Morgan.");
  await expect(page.getByText("Thanks for the call. I'd like to continue to scoping.")).toBeVisible();
  // The quick replies now follow up on the call.
  await expect(page.getByRole("button", { name: "Follow up on the call" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Share a call agenda" })).toHaveCount(0);

  const lab = await browser.newContext();
  const labPage = await lab.newPage();
  await asRole(labPage, "researcher");
  await labPage.goto("/matches");
  await expect(navBadge(labPage, "Conversations")).toHaveText("1");
  await expect(labPage.getByText("How did the call go?")).toBeVisible();
  await labPage.goto("/matches/m1");
  await expect(afterCall(labPage)).toContainText("Dylan wants to continue.");
  await afterCall(labPage).getByRole("button", { name: "Continue to scoping" }).click();
  await expect(afterCall(labPage).getByRole("status")).toContainText("You both chose to continue");

  // The company sees it without reloading.
  await expect(afterCall(page).getByRole("status")).toContainText("You both chose to continue", { timeout: 10_000 });
  await expect(page.locator('[aria-current="step"]')).toContainText("Scoping");
  expect(await db.sql(`SELECT status FROM matches WHERE id = 'm1'`)).toEqual([{ status: "scoping" }]);
  expect(await db.sql(`SELECT side, choice FROM call_outcomes WHERE match_id = 'm1' ORDER BY side`)).toEqual([
    { side: "company", choice: "continue" },
    { side: "researcher", choice: "continue" },
  ]);
  // The chat stays open in scoping.
  await expect(page.getByRole("textbox", { name: "Message" })).toBeVisible();
  await page.goto("/matches");
  // Changed Dec 3 (#16 part B): a scoping match the company hasn't signed the NDA for is labelled
  // "Sign the NDA" (it was "Scoping").
  await expect(page.getByRole("listitem").filter({ hasText: "Applied AI Lab" })).toContainText("Sign the NDA");
  await lab.close();
});

test("either side can say it's not a fit, which closes the match for both", async ({ page, browser, db }) => {
  await callEnded(db);
  await asRole(page, "researcher");
  await page.goto("/matches/m1");
  await afterCall(page).getByRole("button", { name: "Not a fit" }).click();
  const close = afterCall(page).getByRole("button", { name: "Close the match" });
  await expect(close).toBeDisabled();
  await afterCall(page).getByLabel("Why isn't it a fit?").selectOption("Budget");
  await close.click();
  await expect(afterCall(page).getByRole("status")).toContainText("You said it's not a fit (Budget)");
  await expect(page.getByRole("textbox", { name: "Message" })).toHaveCount(0);
  await expect(page.getByText("This match is closed, so the conversation is read-only.")).toBeVisible();

  const company = await browser.newContext();
  const companyPage = await company.newPage();
  await companyPage.goto("/matches/m1");
  await expect(afterCall(companyPage).getByRole("status")).toContainText("Dr. Morgan said it's not a fit (Budget)");
  await expect(companyPage.getByText("Thanks for the call. This isn't a fit for us right now (Budget).")).toBeVisible();
  await expect(companyPage.getByRole("textbox", { name: "Message" })).toHaveCount(0);
  await expect(companyPage.getByRole("button", { name: "Continue to scoping" })).toHaveCount(0);

  expect(await db.sql(`SELECT status FROM matches WHERE id = 'm1'`)).toEqual([{ status: "closed" }]);
  // New Dec 3: the match records who closed it, why, and from which step.
  expect(await db.sql(`SELECT closed_by, closed_reason, closed_from FROM matches WHERE id = 'm1'`)).toEqual([
    { closed_by: "researcher", closed_reason: "Budget", closed_from: "intro_scheduled" },
  ]);
  expect(await db.sql(`SELECT side, choice, reason FROM call_outcomes WHERE match_id = 'm1'`)).toEqual([
    { side: "researcher", choice: "not_fit", reason: "Budget" },
  ]);
  // A closed match stays in the lab's Conversations, labelled Closed.
  await page.goto("/matches");
  await expect(page.getByRole("listitem").filter({ hasText: "false positives" })).toContainText("Closed");
  await company.close();
});

test("another lab can't see the call or answer for this one", async ({ page, db }) => {
  await callEnded(db);
  await asRole(page, "researcher", "nyu-med-imaging");
  await page.goto("/matches/m1");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
