import { expect, test } from "./fixtures";

// Behavior change (Dec 3): the company's Matches page is now called My Challenges.
test.describe("My Challenges (company)", () => {
  test("labels each challenge and its matched labs", async ({ page }) => {
    await page.goto("/matches");
    const group = page
      .locator("main section")
      .filter({ visible: true })
      .filter({
        has: page.getByRole("heading", {
          name: "How can we reduce false positives in medical imaging models?",
        }),
      });
    await expect(group.getByText("Your challenge", { exact: true })).toBeVisible();
    await expect(group.getByText("Matched labs · 2")).toBeVisible();
  });

  test("lists every seed match under its challenge with its status", async ({ page }) => {
    await page.goto("/matches");
    await expect(page.getByRole("heading", { name: "My Challenges", level: 1 })).toBeVisible();
    const group = page.locator("main section").filter({
      has: page.getByRole("heading", {
        name: "How can we reduce false positives in medical imaging models?",
      }),
    });
    const rows = group.getByRole("link");
    // Changed Dec 4: two labs matched this challenge in the smaller seed.
    await expect(rows).toHaveCount(2);
    // The lab that said yes comes first, then by score.
    await expect(rows.nth(0)).toContainText("Applied AI Lab");
    await expect(rows.nth(0)).toContainText("90% match");
    await expect(rows.nth(0)).toContainText("Interested");
    await expect(rows.nth(0)).toContainText("Hi Dylan, I saw your challenge");
    await expect(rows.nth(1)).toContainText("80% match");
    await expect(rows.nth(1)).toContainText("Notified");
  });

  test("opens a match's own details and goes back", async ({ page }) => {
    await page.goto("/matches");
    await page.getByRole("link").filter({ hasText: "NYU Medical Imaging Lab" }).click();
    await expect(page).toHaveURL(/\/matches\/m2$/);
    await expect(page.getByText("80% match").filter({ visible: true })).toBeVisible();
    await expect(page.getByText("Hi Dylan, I saw your challenge").filter({ visible: true })).toHaveCount(0);
    await page.getByRole("main").getByRole("link", { name: "My Challenges" }).click();
    await expect(page).toHaveURL(/\/matches$/);
  });

  test("shows the status after an intro invite", async ({ page, db }) => {
    await db.sql(`UPDATE matches SET status = 'intro_scheduled' WHERE id = 'm1'`);
    await page.goto("/matches");
    await expect(page.getByRole("link").filter({ hasText: "Applied AI Lab" }).first()).toContainText(
      "Intro call invite sent",
    );
  });

  test("shows not found for a match that isn't the company's", async ({ page }) => {
    await page.goto("/matches/m4"); // Clause AI's challenge, not Meridian's.
    await expect(page.getByText(/could not be found|not found/i).first()).toBeVisible();
  });

  test("says so when there are no matches", async ({ page, db }) => {
    await db.sql(`DELETE FROM matches`);
    await page.goto("/matches");
    await expect(page.getByText("No challenges yet.")).toBeVisible();
  });
});
