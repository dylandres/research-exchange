import type { Page } from "@playwright/test";
import { asRole, expect, navBadge, test } from "./fixtures";

// New Dec 3 (build plan #16 part C): the written scope. The lab drafts and sends versions, the
// company comments on sections or accepts, and both accepting the same version starts the project.

const scope = (page: Page) => page.getByRole("region", { name: "Scope" });

async function signBoth(db: { sql: (q: string) => Promise<unknown> }) {
  await db.sql(`UPDATE matches SET status = 'scoping' WHERE id = 'm1'`);
  await db.sql(`INSERT INTO nda_signatures (match_id, side, name) VALUES
    ('m1', 'company', 'Dylan Andres'), ('m1', 'researcher', 'Dr. Alex Morgan')`);
}

// Retry the first typing until the page has hydrated (typing before that is lost).
async function fillApproach(page: Page, text: string) {
  const send = scope(page).getByRole("button", { name: /^Send Version/ });
  await expect(async () => {
    await scope(page).getByLabel("Approach").fill(text, { timeout: 1_000 });
    await expect(send).toBeEnabled({ timeout: 1_000 });
  }).toPass();
}

test("the scope opens only after both sides sign the NDA", async ({ page, db }) => {
  await db.sql(`UPDATE matches SET status = 'scoping' WHERE id = 'm1'`);
  await db.sql(`INSERT INTO nda_signatures (match_id, side, name) VALUES ('m1', 'company', 'Dylan Andres')`);
  await asRole(page, "researcher");
  await page.goto("/matches/m1");
  await expect(page.getByRole("region", { name: "NDA" })).toBeVisible();
  await expect(scope(page)).toHaveCount(0);
});

test("the lab's draft starts from the challenge and stays private until sent", async ({ page, browser, db }) => {
  await signBoth(db);
  await asRole(page, "researcher");
  await page.goto("/matches");
  await expect(page.getByRole("listitem").filter({ hasText: "false positives" })).toContainText("Draft the scope");
  await expect(navBadge(page, "Conversations")).toHaveText("1");

  await page.goto("/matches/m1");
  await expect(scope(page).getByLabel("Timeline")).toHaveValue("12-week pilot");
  await expect(scope(page).getByLabel("Milestone 1 title")).toHaveValue("Kickoff and data access");
  await expect(scope(page).getByRole("button", { name: "Send Version 1 to Dylan" })).toBeDisabled();
  await expect(scope(page)).toContainText("To send: Describe the approach.");

  await fillApproach(page, "Calibrate the screening model per site.");
  await scope(page).getByRole("button", { name: "Save Draft" }).click();
  await expect
    .poll(() => db.sql(`SELECT version, approach, sent_at FROM scopes WHERE match_id = 'm1'`))
    .toEqual([{ version: 1, approach: "Calibrate the screening model per site.", sent_at: null }]);

  // The company doesn't see an unsent draft.
  const company = await browser.newContext();
  const companyPage = await company.newPage();
  await companyPage.goto("/matches/m1");
  await expect(scope(companyPage)).toContainText("Dr. Morgan is drafting the scope.");
  await expect(scope(companyPage)).not.toContainText("Calibrate");
  await expect(scope(companyPage).getByRole("button")).toHaveCount(0);
  await company.close();
});

test("send, comment, revise, and both accept: the match becomes a project", async ({ page, browser, db }) => {
  await signBoth(db);
  const lab = await browser.newContext();
  const labPage = await lab.newPage();
  await asRole(labPage, "researcher");
  await labPage.goto("/matches/m1");
  await fillApproach(labPage, "Calibrate the screening model per site.");
  await scope(labPage).getByRole("button", { name: "Send Version 1 to Dylan" }).click();
  await expect(scope(labPage).getByRole("status")).toHaveText("Version 1 sent. Waiting for Dylan to review it.");
  await expect(scope(labPage).getByRole("button", { name: "Accept version 1" })).toHaveCount(0);
  await expect(labPage.getByText("Sent scope version 1 for review.")).toBeVisible();

  // The company sees it, with a to-do in the list.
  await page.goto("/matches");
  await expect(page.getByRole("listitem").filter({ hasText: "Applied AI Lab" })).toContainText("Review the scope");
  await page.goto("/matches/m1");
  await expect(scope(page)).toContainText("Calibrate the screening model per site.");
  await scope(page).getByRole("button", { name: "Comment on Timeline" }).click();
  await scope(page).getByLabel("Comment on Timeline").fill("Can we do 10 weeks?");
  await scope(page).getByRole("button", { name: "Post" }).click();
  await expect(scope(page)).toContainText("Can we do 10 weeks?");

  // The lab sees the comment live and sends version 2.
  await expect(scope(labPage)).toContainText("Timeline: Can we do 10 weeks?", { timeout: 10_000 });
  await scope(labPage).getByLabel("Timeline").fill("10-week pilot");
  await scope(labPage).getByRole("button", { name: "Send Version 2 to Dylan" }).click();

  await expect(scope(page)).toContainText("Changed since version 1: Timeline", { timeout: 10_000 });
  await expect(scope(page)).toContainText("10-week pilot");
  await expect(scope(page)).not.toContainText("Can we do 10 weeks?"); // comments belong to version 1
  await scope(page).getByRole("button", { name: "Accept version 2" }).click();
  await expect(scope(page).getByRole("status")).toHaveText("You accepted version 2. Waiting for Dr. Morgan.");

  await expect(scope(labPage).getByRole("status")).toHaveText(
    "Dylan accepted version 2. Accept it to start the project.",
    { timeout: 10_000 },
  );
  await scope(labPage).getByRole("button", { name: "Accept version 2" }).click();
  await expect(scope(labPage).getByRole("status")).toHaveText(
    "You both accepted version 2. This is the plan the project follows.",
  );
  // The lab can't edit an accepted scope.
  await expect(scope(labPage).getByRole("button")).toHaveCount(0);

  await expect(scope(page).getByRole("status")).toContainText("You both accepted version 2", { timeout: 10_000 });
  await page.goto("/matches");
  await expect(page.getByRole("listitem").filter({ hasText: "Applied AI Lab" })).toContainText("Project");

  expect(await db.sql(`SELECT status FROM matches WHERE id = 'm1'`)).toEqual([{ status: "project" }]);
  // Scoped to m1 since the seed has an accepted scope too (m10, Dec 3).
  expect(
    await db.sql(
      `SELECT s.version, a.side FROM scope_acceptances a JOIN scopes s ON s.id = a.scope_id
       WHERE s.match_id = 'm1' ORDER BY a.side`,
    ),
  ).toEqual([
    { version: 2, side: "company" },
    { version: 2, side: "researcher" },
  ]);
  // New Dec 3 (#16 part D): the accepted version's milestones become the project's checklist.
  expect(await db.sql(`SELECT position, title FROM milestones WHERE match_id = 'm1' ORDER BY position`)).toEqual([
    { position: 1, title: "Kickoff and data access" },
    { position: 2, title: "False positives < 40%" },
    { position: 3, title: "Sensitivity > 95%" },
  ]);
  await expect(labPage.getByRole("region", { name: "Project" })).toBeVisible();
  await lab.close();
});
