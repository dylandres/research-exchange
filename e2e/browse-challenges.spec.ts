import { asRole, expect, navBadge, test } from "./fixtures";

const card = (page: import("@playwright/test").Page, title: string | RegExp) =>
  page
    .getByRole("listitem")
    .filter({ has: page.getByText(title) })
    .filter({ hasText: "% match" });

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
    // Changed Dec 4: the seed has 2 companies and 3 labs, so Dr. Morgan has one new match.
    await expect(page.getByText("1 challenge", { exact: true })).toBeVisible();
    await expect(page.getByText(/^\d+% match$/)).toHaveText(["80% match"]);
    await expect(card(page, /obligation and deadline/)).toContainText("Clause AI");
    await expect(card(page, /obligation and deadline/)).toContainText("Why matched");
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
    await card(page, /obligation and deadline/)
      .getByRole("button", { name: "Express Interest" })
      .click();
    await expect(card(page, /obligation and deadline/).getByText("Interest sent")).toBeVisible();
    await expect(page.getByText("0 challenges", { exact: true })).toBeVisible();

    await expect
      .poll(async () => (await db.sql<{ status: string }>(`SELECT status FROM matches WHERE id = 'm4'`))[0].status)
      .toBe("interested");
    await expect(navBadge(page, "New Matches")).toHaveCount(0);

    await card(page, /obligation and deadline/)
      .getByRole("link", { name: "Open conversation" })
      .click();
    await expect(page).toHaveURL(/\/matches\/m4$/);
    await expect(
      page.getByRole("heading", { name: /obligation and deadline/ }).filter({ visible: true }),
    ).toBeVisible();

    await page.goto("/challenges");
    await expect(page.getByText(/obligation and deadline/)).toHaveCount(0);
  });

  test("filters by engagement type right away", async ({ page, db }) => {
    // A second new match with another engagement type, so there is something to filter.
    await db.sql(`UPDATE challenges SET engagement_type = 'Sponsored Research' WHERE id = 'report-summaries'`);
    await db.sql(
      `INSERT INTO matches (id, challenge_id, lab_id, score, why_matched, shared_areas)
       VALUES ('t-filter', 'report-summaries', 'ct-applied-ai', 80, 'For the filter test.', '{Healthcare AI}')`,
    );
    await page.reload();
    const group = page.getByRole("group", { name: "Engagement type" });
    await expect(group.getByRole("button")).toHaveText(["All", "Pilot Project", "Sponsored Research"]);

    await group.getByRole("button", { name: "Pilot Project" }).click();
    await expect(card(page, /obligation and deadline/)).toBeVisible();
    await expect(card(page, /radiology reports/)).toHaveCount(0);

    await group.getByRole("button", { name: "Sponsored Research" }).click();
    await expect(card(page, /radiology reports/)).toBeVisible();
    await expect(card(page, /obligation and deadline/)).toHaveCount(0);

    await group.getByRole("button", { name: "All" }).click();
    await expect(page.getByText(/^\d+% match$/)).toHaveCount(2);
  });

  test("outlines tags that match the lab's research areas", async ({ page }) => {
    const clause = card(page, /obligation and deadline/);
    await expect(clause.getByText("Machine Learning", { exact: true })).toHaveClass(/border-brand/);
    await expect(clause.getByText("Natural Language Processing", { exact: true })).not.toHaveClass(/border-brand/);
  });

  test("says so when there's nothing new", async ({ page, db }) => {
    await db.sql(`UPDATE matches SET status = 'interested' WHERE lab_id = 'ct-applied-ai'`);
    await page.reload();
    await expect(page.getByText("No new challenges right now.")).toBeVisible();
  });
});
