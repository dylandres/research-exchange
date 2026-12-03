import type { Page } from "@playwright/test";
import { expect, submitIntake, test } from "./fixtures";

// New Dec 3 (build plan #8): experiment metrics from live activity, behind the console passcode.

async function openMetrics(page: Page) {
  await page.goto("/admin/metrics");
  const passcode = page.getByLabel("Passcode");
  // Wait until the page has streamed in: either signed in already, or asking for the passcode.
  await expect(passcode.or(page.getByRole("heading", { name: "Funnel" }))).toBeVisible();
  if (await passcode.isVisible()) {
    await page.getByLabel("Passcode").fill("test-passcode");
    await page.getByRole("button", { name: "Sign In" }).click();
  }
  await expect(page.getByRole("heading", { name: "Funnel" })).toBeVisible();
}

const row = (page: Page, label: string) =>
  page.getByRole("row").filter({ has: page.getByRole("rowheader", { name: label }) });

test("needs the passcode", async ({ page }) => {
  await page.goto("/admin/metrics");
  await expect(page.getByLabel("Passcode")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Funnel" })).toHaveCount(0);
});

test("leaves the seed data out", async ({ page }) => {
  await openMetrics(page);
  await expect(row(page, "Labs that said yes")).toContainText("0 of 0");
  await expect(row(page, "Intake completion")).toContainText("No data");
});

test("counts a live intake from start to submit, once per visit", async ({ page, db }) => {
  await page.goto("/challenges/new");
  await page.locator("#problem").fill("Live metrics challenge");
  await page.getByRole("button", { name: "Next: Resources" }).click();
  await page.getByRole("button", { name: "Back" }).click();
  await submitIntake(page);
  await expect(page.getByRole("status")).toContainText("Challenge submitted");
  expect(await db.sql(`SELECT kind, source FROM events`)).toEqual([{ kind: "intake_started", source: "live" }]);

  await openMetrics(page);
  await expect(row(page, "Intake completion")).toContainText("1 of 1");
  await expect(row(page, "Intake completion")).toContainText("100%");
  await expect(row(page, "Intake completion")).toContainText("Meets");
  await expect(row(page, "Challenges matched to a lab")).toContainText("1 of 1");
  // Rows without a target aren't marked as passing.
  await expect(row(page, "Challenges matched to a lab")).toContainText("No target");
  await expect(row(page, "Labs that said yes")).toContainText("0 of 2");
});

test("leaves demo mode out", async ({ page, db }) => {
  await page.context().addCookies([{ name: "rx-demo", value: "1", url: "http://localhost:3100" }]);
  await page.goto("/challenges/new");
  await page.locator("#problem").fill("Demo metrics challenge");
  await submitIntake(page);
  await expect(page.getByRole("status")).toContainText("Challenge submitted");
  expect(await db.sql(`SELECT source FROM events`)).toEqual([{ source: "demo" }]);

  await openMetrics(page);
  await expect(row(page, "Intake completion")).toContainText("0 of 0");
  await expect(row(page, "Challenges matched to a lab")).toContainText("0 of 0");
});
