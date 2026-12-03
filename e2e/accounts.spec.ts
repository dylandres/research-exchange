import { asRole, expect, navBadge, test, submitIntake } from "./fixtures";

const menu = (page: import("@playwright/test").Page) => page.getByRole("button", { name: /Switch account/ });

// New Dec 3: click your avatar to sign in as another company or another lab.
test.describe("switching accounts", () => {
  test("a company can sign in as another company", async ({ page }) => {
    await page.goto("/challenges/new");
    await expect(menu(page)).toContainText("Dylan Andres");
    await expect(menu(page)).toContainText("Meridian Health");

    await menu(page).click();
    const options = page.getByRole("menu", { name: "Sign in as another company" }).getByRole("menuitemradio");
    // Changed Dec 3 (#10): the seed has 6 companies.
    await expect(options).toHaveCount(6);
    await expect(options.filter({ hasText: "Dylan Andres" })).toHaveAttribute("aria-checked", "true");
    await options.filter({ hasText: "Priya Nair" }).click();

    await expect(page).toHaveURL(/\/challenges\/new$/);
    await expect(menu(page)).toContainText("Priya Nair");
    await expect(menu(page)).toContainText("Harbor Health Network");
    // The form starts with Harbor's own example challenge.
    await expect(page.locator("#problem")).toHaveValue("Summarize discharge notes for primary care follow-up");
    // Harbor's labs haven't said yes yet.
    await expect(navBadge(page, "My Challenges")).toHaveCount(0);

    await page.getByRole("navigation").getByRole("link", { name: "My Challenges" }).click();
    const groups = page.locator("main section").filter({ visible: true });
    await expect(groups.getByRole("heading")).toHaveText(["Summarize discharge notes for primary care follow-up"]);
    await expect(groups.getByRole("link")).toHaveCount(1);
    await expect(groups.getByRole("link")).toContainText("Applied AI Lab");
  });

  test("a lab can sign in as another lab", async ({ page }) => {
    await asRole(page, "researcher");
    await page.goto("/challenges");
    await menu(page).click();
    const options = page.getByRole("menu", { name: "Sign in as another researcher" }).getByRole("menuitemradio");
    // Changed Dec 3 (#10): the seed has 8 labs, listed by id.
    await expect(options).toHaveText([
      /Dr\. Mei Lin/,
      /Prof\. Sarah Kim/,
      /Dr\. Alex Morgan/,
      /Dr\. Hannah Okafor/,
      /Prof\. Jonah Feld/,
      /Dr\. Rosa Alvarez/,
      /Dr\. Michael Torres/,
      /Prof\. Daniel Reyes/,
    ]);
    await options.filter({ hasText: "Dr. Michael Torres" }).click();

    await expect(page).toHaveURL(/\/challenges$/);
    await expect(menu(page)).toContainText("NYU Medical Imaging Lab");
    await expect(page.getByText(/^\d+% match$/)).toHaveText(["88% match"]);
    await expect(navBadge(page, "New Matches")).toHaveText("1");

    await page.getByRole("navigation").getByRole("link", { name: "Lab Profile" }).click();
    await expect(page).toHaveURL(/\/labs\/nyu-med-imaging$/);
    await expect(page.getByRole("button", { name: "Save Profile" })).toBeVisible();
  });

  test("each side keeps its own account when switching roles", async ({ page }) => {
    await asRole(page, "company", "northfield");
    await page.goto("/challenges/new");
    await page.getByRole("button", { name: "Researcher" }).click();
    await expect(menu(page)).toContainText("Dr. Alex Morgan");
    await page.getByRole("button", { name: "Company" }).click();
    await expect(menu(page)).toContainText("Marcus Lee");
  });

  test("a new challenge belongs to the signed-in company", async ({ page, db }) => {
    await asRole(page, "company", "harbor");
    await page.goto("/challenges/new");
    await page.locator("#problem").fill("Flag missed follow-up appointments");
    await submitIntake(page);
    await expect(page.getByRole("status")).toContainText("Challenge submitted");
    const [row] = await db.sql<{ company_id: string }>(`SELECT company_id FROM challenges WHERE title = $1`, [
      "Flag missed follow-up appointments",
    ]);
    expect(row.company_id).toBe("harbor");
  });

  test("one company can't open another company's match", async ({ page }) => {
    await asRole(page, "company", "harbor");
    await page.goto("/matches/m1"); // Meridian's
    await expect(page.getByText(/could not be found|not found/i).first()).toBeVisible();
  });

  test("another lab's conversation stays private", async ({ page }) => {
    await asRole(page, "researcher", "columbia-vision");
    await page.goto("/matches/m1"); // Dr. Morgan's
    await expect(page.getByText(/could not be found|not found/i).first()).toBeVisible();
  });

  test("a lab can only edit its own profile", async ({ page }) => {
    await asRole(page, "researcher", "columbia-vision");
    await page.goto("/labs/ct-applied-ai");
    await expect(page.locator("#focus")).toHaveCount(0);
    await page.goto("/labs/columbia-vision");
    await expect(page.locator("#focus")).toBeVisible();
  });

  test("a tab notices an account switch in another tab", async ({ page }) => {
    await page.goto("/matches/m1");
    await expect(page.getByPlaceholder(/Write a message/)).toBeVisible();
    const other = await page.context().newPage();
    await other.goto("/challenges/new");
    await menu(other).click();
    await other.getByRole("menuitemradio").filter({ hasText: "Marcus Lee" }).click();
    await expect(menu(other)).toContainText("Marcus Lee");
    await expect(
      page.getByRole("alert").filter({ hasText: "You switched roles or accounts in another tab." }),
    ).toBeVisible({ timeout: 10_000 });
  });

  test("ignores an unknown account", async ({ page }) => {
    await asRole(page, "company", "no-such-company");
    await page.goto("/matches");
    await expect(page.getByText("No challenges yet.")).toBeVisible();
  });

  // New Dec 3 (#10): the richer seed data works for the new accounts too.
  test("a newer company and lab see their own seed conversation", async ({ page }) => {
    await asRole(page, "company", "gridline");
    await page.goto("/matches");
    const group = page
      .locator("main section")
      .filter({ visible: true })
      .filter({ hasText: "forecast building energy" });
    await expect(group.getByRole("link").filter({ hasText: "Energy Systems Lab" })).toContainText("Interested");
    await expect(navBadge(page, "My Challenges")).toHaveText("1");

    await asRole(page, "researcher", "columbia-energy");
    await page.goto("/matches");
    await expect(page.getByRole("listitem").filter({ hasText: "Gridline Energy" })).toContainText(
      "They're 60 mid-size office buildings",
    );
  });
});
