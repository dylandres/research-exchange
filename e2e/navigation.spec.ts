import { asRole, expect, matchesBadge, test } from "./fixtures";

test.describe("home redirect", () => {
  test("sends a new visitor to the company's Submit screen", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/challenges\/new$/);
    await expect(page.getByRole("heading", { name: "Submit a Research Challenge" })).toBeVisible();
  });

  test("sends a researcher to Browse Challenges", async ({ page }) => {
    await asRole(page, "researcher");
    await page.goto("/");
    await expect(page).toHaveURL(/\/challenges$/);
    await expect(page.getByRole("heading", { name: "Browse Research Challenges" })).toBeVisible();
  });
});

test.describe("demo role switcher", () => {
  test("switches roles and remembers the choice after a reload", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Dylan Andres").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Company" })).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "Researcher" }).click();
    await expect(page).toHaveURL(/\/challenges$/);
    await expect(page.getByText("Dr. Alex Morgan").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Researcher" })).toHaveAttribute("aria-pressed", "true");

    await page.reload();
    await expect(page.getByText("Dr. Alex Morgan").first()).toBeVisible();

    await page.getByRole("button", { name: "Company" }).click();
    await expect(page).toHaveURL(/\/challenges\/new$/);
    await expect(page.getByText("Dylan Andres").first()).toBeVisible();
  });
});

test.describe("sidebar", () => {
  test("company sees its own links and the seed match count", async ({ page }) => {
    await page.goto("/challenges/new");
    const nav = page.getByRole("navigation");
    await expect(nav.getByRole("link", { name: "Submit a Research Challenge" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Browse Challenges" })).toHaveCount(0);
    await expect(matchesBadge(page)).toHaveText("3");
  });

  test("researcher sees Browse Challenges and its match count", async ({ page }) => {
    await asRole(page, "researcher");
    await page.goto("/challenges");
    const nav = page.getByRole("navigation");
    await expect(nav.getByRole("link", { name: "Browse Challenges" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Submit a Research Challenge" })).toHaveCount(0);
    await expect(matchesBadge(page)).toHaveText("3");
  });

  test("unbuilt sections are shown but not linked", async ({ page }) => {
    await page.goto("/challenges/new");
    const nav = page.getByRole("navigation");
    for (const label of ["Dashboard", "Messages", "Projects", "Company Profile", "Settings"]) {
      await expect(nav.locator('[title="Not built yet"]', { hasText: label })).toBeVisible();
      await expect(nav.getByRole("link", { name: label })).toHaveCount(0);
    }
  });
});
