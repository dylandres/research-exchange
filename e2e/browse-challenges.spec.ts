import { asRole, expect, test } from "./fixtures";

const card = (page: import("@playwright/test").Page, title: string | RegExp) =>
  page.getByRole("listitem").filter({ has: page.getByText(title) }).filter({ hasText: "% match" });

test.describe("Browse Research Challenges", () => {
  test.beforeEach(async ({ page }) => {
    await asRole(page, "researcher");
    await page.goto("/challenges");
  });

  test("shows the lab's profile and its matched challenges, best match first", async ({ page }) => {
    await expect(page.locator("#focus")).toHaveValue(/Interpretable and robust machine learning/);
    await expect(page.locator("#capacity")).toHaveValue("1 PhD student and 20% PI time, starting January 2027");
    await expect(page.getByRole("button", { name: "Sponsored Research" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "Consulting" })).toHaveAttribute("aria-pressed", "false");

    await expect(page.getByText("3 challenges")).toBeVisible();
    const scores = page.getByText(/^\d+% match$/);
    await expect(scores).toHaveText(["95% match", "81% match", "78% match"]);
    await expect(card(page, /reduce false positives/)).toContainText("Meridian Health");
    await expect(card(page, /reduce false positives/)).toContainText("Why matched");
  });

  test("shows interest the lab already sent", async ({ page }) => {
    await expect(card(page, /reduce false positives/).getByText("Interest sent")).toBeVisible();
    await expect(card(page, /discharge notes/).getByRole("button", { name: "Express Interest" })).toBeVisible();
  });

  test("saves Express Interest", async ({ page, db }) => {
    await card(page, /discharge notes/).getByRole("button", { name: "Express Interest" }).click();
    await expect(card(page, /discharge notes/).getByText("Interest sent")).toBeVisible();

    await expect
      .poll(async () => (await db.sql<{ status: string }>(`SELECT status FROM matches WHERE id = 'm4'`))[0].status)
      .toBe("interested");

    await page.reload();
    await expect(card(page, /discharge notes/).getByText("Interest sent")).toBeVisible();
  });

  test("filters by engagement type when searching", async ({ page }) => {
    await page.getByRole("button", { name: "Pilot Project" }).click();
    // The list only changes after Find Matching Challenges.
    await expect(page.getByText("3 challenges")).toBeVisible();

    await page.getByRole("button", { name: /Find Matching Challenges/ }).click();
    await expect(page.getByText("1 challenge", { exact: true })).toBeVisible();
    await expect(card(page, /defect detection/)).toBeVisible();

    await page.getByRole("button", { name: "Sponsored Research" }).click();
    await page.getByRole("button", { name: /Find Matching Challenges/ }).click();
    await expect(page.getByText("No challenges match these engagement types.")).toBeVisible();
  });

  test("outlines tags that match the lab's research areas", async ({ page }) => {
    const tag = card(page, /reduce false positives/).getByText("Medical Imaging", { exact: true });
    await expect(tag).toHaveClass(/border-brand/);
    await page.getByRole("button", { name: "Remove Medical Imaging" }).click();
    await expect(tag).not.toHaveClass(/border-brand/);
  });
});
