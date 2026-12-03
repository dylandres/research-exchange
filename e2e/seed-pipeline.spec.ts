import type { Page } from "@playwright/test";
import { asRole, expect, test } from "./fixtures";

// New Dec 3: two seed matches further along, so a live demo can show every step.
// m8 (Parcel Loop ↔ Prof. Reyes): the intro call was yesterday. m10 (Clause AI ↔ Dr. Okafor):
// a running project with a milestone waiting for confirmation.

const project = (page: Page) => page.getByRole("region", { name: "Project" });
const banner = (page: Page) => page.getByRole("region", { name: "Demo mode" });

test("Parcel Loop's call with Prof. Reyes has ended, so both sides are asked how it went", async ({ page }) => {
  await asRole(page, "company", "parcel-loop");
  await page.goto("/matches");
  await expect(page.getByRole("link").filter({ hasText: "Robotics and Automation Lab" })).toContainText(
    "How did the call go?",
  );
  await page.goto("/matches/m8");
  await expect(page.getByRole("button", { name: "Continue to scoping" })).toBeVisible();

  await asRole(page, "researcher", "nyu-robotics");
  await page.goto("/matches/m8");
  await expect(page.getByRole("button", { name: "Continue to scoping" })).toBeVisible();
});

test("Clause AI's project with Dr. Okafor is running", async ({ page }) => {
  await asRole(page, "company", "clause");
  await page.goto("/matches");
  await expect(page.getByRole("link").filter({ hasText: "Language Technologies Lab" })).toContainText(
    "Milestone to confirm",
  );
  await page.goto("/projects");
  await expect(page.getByRole("listitem").filter({ hasText: "obligation" })).toContainText("1 of 4 milestones");
  await page.goto("/matches/m10");
  await expect(project(page)).toContainText("1 of 4 milestones confirmed");
  await expect(project(page)).toContainText("Baseline report: 91% of obligations found");
  await expect(page.getByRole("region", { name: "Scope" })).toContainText("You both accepted version 1");
  // The project comes first; the NDA and data details stay visible below it.
  const top = async (name: string) => (await page.getByRole("region", { name }).boundingBox())!.y;
  expect(await top("Project")).toBeLessThan(await top("NDA"));
  await expect(page.getByRole("region", { name: "NDA" })).toContainText("Signed by Omar Haddad");
  await expect(page.getByRole("region", { name: "Data details" }).getByLabel("What data exists")).toHaveValue(
    /2,400 signed vendor/,
  );

  await asRole(page, "researcher", "ct-language");
  await page.goto("/matches/m10");
  await expect(project(page).getByRole("button", { name: "Deliver Milestone 3" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Data details" })).toContainText("About 9 GB");
});

test("demo reset puts a confirmed seed milestone back", async ({ page, db }) => {
  await asRole(page, "company", "clause");
  await page.goto("/matches/m10");
  await page.getByRole("button", { name: /Switch account/ }).click();
  await page.getByRole("menuitem", { name: /Start demo mode/ }).click();
  await expect(banner(page)).toBeVisible();

  await project(page).getByRole("button", { name: "Confirm Milestone 2" }).click();
  await expect(project(page)).toContainText("2 of 4 milestones confirmed");

  await banner(page).getByRole("button", { name: "Reset demo" }).click();
  await banner(page).getByRole("button", { name: "Yes, reset" }).click();
  await expect(banner(page).getByRole("status")).toHaveText("Demo reset");
  expect(
    await db.sql(`SELECT confirmed_at IS NULL AS open, delivered_at IS NOT NULL AS delivered
                  FROM milestones WHERE id = 'm10-milestone-2'`),
  ).toEqual([{ open: true, delivered: true }]);
  expect(await db.sql(`SELECT count(*)::int AS n FROM messages WHERE source = 'demo'`)).toEqual([{ n: 0 }]);
});
