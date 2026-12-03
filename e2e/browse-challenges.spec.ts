import { asRole, expect, navBadge, test } from "./fixtures";

const card = (page: import("@playwright/test").Page, title: string | RegExp) =>
  page.getByRole("listitem").filter({ has: page.getByText(title) }).filter({ hasText: "% match" });

// Behavior change (Dec 3): Browse became New Matches. It lists only challenges the lab hasn't
// answered; the expertise form moved to Lab Profile (where it's saved), and the engagement
// filter applies instantly.
test.describe("New Matches (researcher)", () => {
  test.beforeEach(async ({ page }) => {
    await asRole(page, "researcher");
    await page.goto("/challenges");
  });

  test("lists only unanswered challenges, best match first", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "New Matches", level: 1 })).toBeVisible();
    await expect(page.getByText("2 challenges")).toBeVisible();
    await expect(page.getByText(/^\d+% match$/)).toHaveText(["81% match", "78% match"]);
    await expect(card(page, /discharge notes/)).toContainText("Harbor Health Network");
    await expect(card(page, /discharge notes/)).toContainText("Why matched");
    // Dr. Morgan already said yes to Meridian's challenge, so it's a conversation now.
    await expect(page.getByText(/reduce false positives/)).toHaveCount(0);
    await expect(page.locator("#focus")).toHaveCount(0);
  });

  test("explains what drives the matches and links to the lab profile", async ({ page }) => {
    await expect(page.getByText(/Machine Learning, Medical Imaging, Model Interpretability, Robustness/)).toBeVisible();
    await page.getByRole("link", { name: "Edit your lab profile" }).click();
    await expect(page).toHaveURL(/\/labs\/ct-applied-ai$/);
  });

  test("saying yes opens a conversation and leaves the list", async ({ page, db }) => {
    await card(page, /discharge notes/).getByRole("button", { name: "Express Interest" }).click();
    await expect(card(page, /discharge notes/).getByText("Interest sent")).toBeVisible();
    await expect(page.getByText("1 challenge", { exact: true })).toBeVisible();

    await expect
      .poll(async () => (await db.sql<{ status: string }>(`SELECT status FROM matches WHERE id = 'm4'`))[0].status)
      .toBe("interested");
    await expect(navBadge(page, "New Matches")).toHaveText("1");

    await card(page, /discharge notes/).getByRole("link", { name: "Open conversation" }).click();
    await expect(page).toHaveURL(/\/matches\/m4$/);
    await expect(page.getByRole("heading", { name: /discharge notes/ }).filter({ visible: true })).toBeVisible();

    await page.goto("/challenges");
    await expect(page.getByText(/discharge notes/)).toHaveCount(0);
  });

  test("filters by engagement type right away", async ({ page }) => {
    const group = page.getByRole("group", { name: "Engagement type" });
    await expect(group.getByRole("button")).toHaveText(["All", "Pilot Project", "Sponsored Research"]);

    await group.getByRole("button", { name: "Pilot Project" }).click();
    await expect(card(page, /discharge notes/)).toBeVisible();
    await expect(card(page, /defect detection/)).toHaveCount(0);

    await group.getByRole("button", { name: "Sponsored Research" }).click();
    await expect(card(page, /defect detection/)).toBeVisible();
    await expect(card(page, /discharge notes/)).toHaveCount(0);

    await group.getByRole("button", { name: "All" }).click();
    await expect(page.getByText(/^\d+% match$/)).toHaveCount(2);
  });

  test("outlines tags that match the lab's research areas", async ({ page }) => {
    await expect(card(page, /defect detection/).getByText("Robustness", { exact: true })).toHaveClass(/border-brand/);
    await expect(card(page, /defect detection/).getByText("Computer Vision", { exact: true })).not.toHaveClass(
      /border-brand/,
    );
  });

  test("says so when there's nothing new", async ({ page, db }) => {
    await db.sql(`UPDATE matches SET status = 'interested' WHERE lab_id = 'ct-applied-ai'`);
    await page.reload();
    await expect(page.getByText("No new challenges right now.")).toBeVisible();
  });
});
