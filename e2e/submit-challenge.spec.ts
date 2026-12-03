import { asRole, expect, navBadge, test } from "./fixtures";

test.describe("Submit a Research Challenge", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/challenges/new");
  });

  test("starts with the example challenge filled in", async ({ page }) => {
    await expect(page.locator("#problem")).toHaveValue(
      "How can we reduce false positives in medical imaging models?",
    );
    await expect(page.locator("#goal")).toHaveValue("- False positives < 40%\n- Sensitivity > 95%");
    await expect(page.getByRole("button", { name: "Remove Computer Vision" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Remove Medical Imaging" })).toBeVisible();
    // Changed Dec 3: no empty "Matching Labs" card before submitting; it appears with the results.
    await expect(page.getByRole("heading", { name: "Matching Labs" })).toHaveCount(0);
  });

  test("requires a problem statement, a goal and a research area", async ({ page }) => {
    const submit = page.getByRole("button", { name: "Submit Challenge" });
    await expect(submit).toBeEnabled();

    await page.locator("#problem").fill("");
    await expect(submit).toBeDisabled();
    await page.locator("#problem").fill("A problem");
    await expect(submit).toBeEnabled();

    await page.locator("#goal").fill("  ");
    await expect(submit).toBeDisabled();
    await page.locator("#goal").fill("A goal");

    await page.getByRole("button", { name: "Remove Computer Vision" }).click();
    await page.getByRole("button", { name: "Remove Medical Imaging" }).click();
    await expect(submit).toBeDisabled();
    await page.getByLabel("Add a research area").selectOption("Robustness");
    await expect(page.getByRole("button", { name: "Remove Robustness" })).toBeVisible();
    await expect(submit).toBeEnabled();
  });

  test("saves the challenge and notifies labs that share a research area", async ({ page, db }) => {
    await page.locator("#problem").fill("Flag unreliable sensor readings");
    await page.locator("#goal").fill("- Catch 90% of bad readings\n- Under 5% false alarms");
    await page.getByRole("button", { name: "Submit Challenge" }).click();

    await expect(page.getByRole("status")).toContainText("Challenge submitted");
    await expect(page.getByRole("status")).toContainText("2 labs");
    await expect(page.getByRole("heading", { name: "Matching Labs" })).toBeVisible();
    const notified = page.getByRole("listitem").filter({ hasText: "Notified" });
    await expect(notified).toHaveCount(2);
    await expect(notified.nth(0)).toContainText("Applied AI Lab");
    await expect(notified.nth(1)).toContainText("NYU Medical Imaging Lab");
    await expect(page.getByRole("button", { name: "Challenge Submitted" })).toBeDisabled();

    const [challenge] = await db.sql<{ id: string; company_id: string; goal: string[]; research_areas: string[] }>(
      `SELECT id, company_id, goal, research_areas FROM challenges WHERE title = $1`,
      ["Flag unreliable sensor readings"],
    );
    expect(challenge.company_id).toBe("meridian");
    expect(challenge.goal).toEqual(["Catch 90% of bad readings", "Under 5% false alarms"]);
    expect(challenge.research_areas).toEqual(["Computer Vision", "Medical Imaging"]);

    const matches = await db.sql<{ lab_id: string; score: number; status: string }>(
      `SELECT lab_id, score, status FROM matches WHERE challenge_id = $1 ORDER BY lab_id`,
      [challenge.id],
    );
    expect(matches).toEqual([
      { lab_id: "ct-applied-ai", score: 80, status: "notified" },
      { lab_id: "nyu-med-imaging", score: 80, status: "notified" },
    ]);

    // Behavior change (Dec 3): badges count what needs the user. The new challenge is now
    // waiting for Dr. Morgan's answer, so the lab's New Matches count goes from 2 to 3.
    await asRole(page, "researcher");
    await page.goto("/challenges");
    await expect(navBadge(page, "New Matches")).toHaveText("3");
  });

  test("says the team will match by hand when no lab fits", async ({ page, db }) => {
    await page.locator("#problem").fill("Stronger battery materials");
    await page.getByRole("button", { name: "Remove Computer Vision" }).click();
    await page.getByRole("button", { name: "Remove Medical Imaging" }).click();
    await page.getByLabel("Add a research area").selectOption("Materials Science");
    await page.getByRole("button", { name: "Submit Challenge" }).click();

    await expect(page.getByRole("status")).toContainText("find researchers for you by hand");
    await expect(page.getByText("Labs notified")).toHaveCount(0);

    const rows = await db.sql(
      `SELECT m.id FROM matches m JOIN challenges c ON c.id = m.challenge_id WHERE c.title = $1`,
      ["Stronger battery materials"],
    );
    expect(rows).toHaveLength(0);
    expect(await db.sql(`SELECT id FROM challenges WHERE title = $1`, ["Stronger battery materials"])).toHaveLength(1);
  });
});
