import type { Page } from "@playwright/test";
import { asRole, expect, navBadge, test } from "./fixtures";

// New Dec 3 (build plan #16 part D): the project. The lab delivers milestones, the company
// confirms them or asks for changes, the last confirmation completes it, and each side reviews.

const project = (page: Page) => page.getByRole("region", { name: "Project" });
const milestone = (page: Page, n: number) =>
  project(page).getByRole("listitem", { name: new RegExp(`^Milestone ${n}:`) });

// m1 as a project started five weeks ago, from an accepted scope with two milestones.
async function startProject(db: { sql: (q: string) => Promise<unknown> }) {
  await db.sql(
    `UPDATE matches SET status = 'project', project_started_at = now() - interval '5 weeks' WHERE id = 'm1'`,
  );
  await db.sql(`INSERT INTO nda_signatures (match_id, side, name) VALUES
    ('m1', 'company', 'Dylan Andres'), ('m1', 'researcher', 'Dr. Alex Morgan')`);
  await db.sql(`INSERT INTO scopes (id, match_id, version, approach, milestones, timeline, sent_at)
    VALUES ('s1', 'm1', 1, 'Calibrate per site', '[]', '12-week pilot', now())`);
  await db.sql(`INSERT INTO scope_acceptances (scope_id, side) VALUES ('s1', 'company'), ('s1', 'researcher')`);
  await db.sql(`INSERT INTO milestones (id, match_id, position, title, due, deliverable) VALUES
    ('ms1', 'm1', 1, 'Baseline results', 'Week 4', 'Error analysis'),
    ('ms2', 'm1', 2, 'Final model', 'Week 12', 'Model and report')`);
}

test("both sides list the project, with its progress", async ({ page, browser, db }) => {
  await page.goto("/projects");
  await expect(page.getByText("No projects yet.")).toBeVisible();
  await startProject(db);
  await page.reload();
  const row = page.getByRole("listitem").filter({ hasText: "false positives" });
  await expect(row).toContainText("Applied AI Lab");
  await expect(row).toContainText("Running");
  await expect(row).toContainText("0 of 2 milestones");

  const lab = await browser.newContext();
  const labPage = await lab.newPage();
  await asRole(labPage, "researcher");
  await labPage.goto("/projects");
  await expect(labPage.getByRole("listitem").filter({ hasText: "false positives" })).toContainText("Meridian Health");
  // Another lab has none.
  await asRole(labPage, "researcher", "nyu-med-imaging");
  await labPage.goto("/projects");
  await expect(labPage.getByText("No projects yet.")).toBeVisible();
  await lab.close();
});

test("deliver, ask for changes, confirm, complete and review", async ({ page, browser, db }) => {
  await startProject(db);
  const lab = await browser.newContext();
  const labPage = await lab.newPage();
  await asRole(labPage, "researcher");
  await labPage.goto("/matches/m1");
  await expect(project(labPage)).toContainText("0 of 2 milestones confirmed");
  // Week 4 of a project that started five weeks ago is overdue; Week 12 isn't.
  await expect(milestone(labPage, 1)).toContainText("Overdue");
  await expect(milestone(labPage, 2)).not.toContainText("Overdue");
  // Only the company confirms.
  await expect(project(labPage).getByRole("button", { name: /^Confirm/ })).toHaveCount(0);

  await expect(async () => {
    await milestone(labPage, 1).getByRole("button", { name: "Deliver Milestone 1" }).click({ timeout: 1_000 });
    await expect(milestone(labPage, 1).getByLabel("Delivery note or link")).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await milestone(labPage, 1).getByLabel("Delivery note or link").fill("https://example.org/baseline");
  await milestone(labPage, 1).getByRole("button", { name: "Mark Delivered" }).click();
  await expect(milestone(labPage, 1)).toContainText("waiting for Dylan");
  await expect(milestone(labPage, 1)).not.toContainText("Overdue");

  // The company sees it in the list and asks for changes.
  await page.goto("/matches");
  await expect(page.getByRole("listitem").filter({ hasText: "Applied AI Lab" })).toContainText("Milestone to confirm");
  await expect(navBadge(page, "My Challenges")).toHaveText("2");
  await page.goto("/matches/m1");
  await expect(milestone(page, 1)).toContainText("https://example.org/baseline");
  await expect(project(page).getByRole("button", { name: /^Deliver/ })).toHaveCount(0);
  // New Dec 3: after the intro call the header no longer offers to schedule one.
  await expect(page.getByRole("button", { name: "Schedule Intro Call" })).toHaveCount(0);
  await milestone(page, 1).getByRole("button", { name: "Ask for changes to Milestone 1" }).click();
  await milestone(page, 1).getByLabel("What needs to change?").fill("Add the per-site breakdown");
  await milestone(page, 1).getByRole("button", { name: "Send Back" }).click();
  await expect(milestone(page, 1)).toContainText("Changes asked: Add the per-site breakdown");

  // The lab sees the request live and delivers again.
  await expect(milestone(labPage, 1)).toContainText("Changes asked: Add the per-site breakdown", { timeout: 10_000 });
  await milestone(labPage, 1).getByRole("button", { name: "Deliver Milestone 1" }).click();
  await milestone(labPage, 1).getByLabel("Delivery note or link").fill("Now with the per-site breakdown");
  await milestone(labPage, 1).getByRole("button", { name: "Mark Delivered" }).click();
  await milestone(labPage, 2).getByRole("button", { name: "Deliver Milestone 2" }).click();
  await milestone(labPage, 2).getByLabel("Delivery note or link").fill("Final report attached");
  await milestone(labPage, 2).getByRole("button", { name: "Mark Delivered" }).click();
  await expect(milestone(labPage, 2)).toContainText("waiting for Dylan");

  await milestone(page, 1).getByRole("button", { name: "Confirm Milestone 1" }).click({ timeout: 10_000 });
  await expect(project(page)).toContainText("1 of 2 milestones confirmed");
  await milestone(page, 2).getByRole("button", { name: "Confirm Milestone 2" }).click({ timeout: 10_000 });
  await expect(project(page)).toContainText("Every milestone is confirmed. The project is complete.");
  await expect(page.getByText("Every milestone is confirmed. The project is complete.").last()).toBeVisible();

  // Reviews: each side once.
  await project(page).getByRole("button", { name: "4 stars" }).click();
  await project(page).getByLabel("One line about the project").fill("Clear, fast and useful.");
  await project(page).getByRole("button", { name: "Leave Review" }).click();
  await expect(project(page)).toContainText("You: ★★★★☆ Clear, fast and useful.");

  await expect(project(labPage)).toContainText("Dylan: ★★★★☆ Clear, fast and useful.", { timeout: 10_000 });
  await project(labPage).getByRole("button", { name: "5 stars" }).click();
  await project(labPage).getByRole("button", { name: "Leave Review" }).click();
  await expect(project(page)).toContainText("Dr. Morgan: ★★★★★", { timeout: 10_000 });

  expect(await db.sql(`SELECT status FROM matches WHERE id = 'm1'`)).toEqual([{ status: "completed" }]);
  expect(await db.sql(`SELECT side, rating, body FROM reviews ORDER BY side`)).toEqual([
    { side: "company", rating: 4, body: "Clear, fast and useful." },
    { side: "researcher", rating: 5, body: "" },
  ]);
  await page.goto("/projects");
  await expect(page.getByRole("listitem").filter({ hasText: "false positives" })).toContainText("Completed");
  await lab.close();
});
