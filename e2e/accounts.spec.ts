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
    // Changed Dec 4: the seed has 2 companies.
    await expect(options).toHaveCount(2);
    await expect(options.filter({ hasText: "Dylan Andres" })).toHaveAttribute("aria-checked", "true");
    await options.filter({ hasText: "Omar Haddad" }).click();

    const clauseChallenge =
      "Can we extract every obligation and deadline from a contract, and know when we missed one?";
    await expect(page).toHaveURL(/\/challenges\/new$/);
    await expect(menu(page)).toContainText("Omar Haddad");
    await expect(menu(page)).toContainText("Clause AI");
    // The form starts with Clause's own example challenge.
    await expect(page.locator("#problem")).toHaveValue(clauseChallenge);

    await page.getByRole("navigation").getByRole("link", { name: "My Challenges" }).click();
    const groups = page.locator("main section").filter({ visible: true });
    await expect(groups.getByRole("heading")).toHaveText([clauseChallenge]);
    await expect(groups.getByRole("link")).toHaveCount(2);
    await expect(groups.getByRole("link").filter({ hasText: "Language Technologies Lab" })).toHaveCount(1);
    await expect(groups.getByRole("link").filter({ hasText: "Applied AI Lab" })).toHaveCount(1);
  });

  test("a lab can sign in as another lab", async ({ page }) => {
    await asRole(page, "researcher");
    await page.goto("/challenges");
    await menu(page).click();
    const options = page.getByRole("menu", { name: "Sign in as another researcher" }).getByRole("menuitemradio");
    // Changed Dec 4: the seed has 3 labs, listed by id.
    await expect(options).toHaveText([/Dr\. Alex Morgan/, /Dr\. Hannah Okafor/, /Dr\. Michael Torres/]);
    await options.filter({ hasText: "Dr. Michael Torres" }).click();

    await expect(page).toHaveURL(/\/challenges$/);
    await expect(menu(page)).toContainText("NYU Medical Imaging Lab");
    await expect(page.getByText(/^\d+% match$/)).toHaveText(["80% match"]);
    await expect(navBadge(page, "New Matches")).toHaveText("1");

    await page.getByRole("navigation").getByRole("link", { name: "Lab Profile" }).click();
    await expect(page).toHaveURL(/\/labs\/nyu-med-imaging$/);
    await expect(page.getByRole("button", { name: "Save Profile" })).toBeVisible();
  });

  test("each side keeps its own account when switching roles", async ({ page }) => {
    await asRole(page, "company", "clause");
    await page.goto("/challenges/new");
    await page.getByRole("button", { name: "Researcher" }).click();
    await expect(menu(page)).toContainText("Dr. Alex Morgan");
    await page.getByRole("button", { name: "Company" }).click();
    await expect(menu(page)).toContainText("Omar Haddad");
  });

  test("a new challenge belongs to the signed-in company", async ({ page, db }) => {
    await asRole(page, "company", "clause");
    await page.goto("/challenges/new");
    await page.locator("#problem").fill("Flag missed follow-up appointments");
    await submitIntake(page);
    await expect(page.getByRole("status")).toContainText("Challenge submitted");
    const [row] = await db.sql<{ company_id: string }>(`SELECT company_id FROM challenges WHERE title = $1`, [
      "Flag missed follow-up appointments",
    ]);
    expect(row.company_id).toBe("clause");
  });

  test("one company can't open another company's match", async ({ page }) => {
    await asRole(page, "company", "clause");
    await page.goto("/matches/m1"); // Meridian's
    await expect(page.getByText(/could not be found|not found/i).first()).toBeVisible();
  });

  test("another lab's conversation stays private", async ({ page }) => {
    await asRole(page, "researcher", "ct-language");
    await page.goto("/matches/m1"); // Dr. Morgan's
    await expect(page.getByText(/could not be found|not found/i).first()).toBeVisible();
  });

  test("a lab can only edit its own profile", async ({ page }) => {
    await asRole(page, "researcher", "ct-language");
    await page.goto("/labs/ct-applied-ai");
    await expect(page.locator("#focus")).toHaveCount(0);
    await page.goto("/labs/ct-language");
    await expect(page.locator("#focus")).toBeVisible();
  });

  test("a tab notices an account switch in another tab", async ({ page }) => {
    await page.goto("/matches/m1");
    await expect(page.getByPlaceholder(/Write a message/)).toBeVisible();
    const other = await page.context().newPage();
    await other.goto("/challenges/new");
    await menu(other).click();
    await other.getByRole("menuitemradio").filter({ hasText: "Omar Haddad" }).click();
    await expect(menu(other)).toContainText("Omar Haddad");
    await expect(
      page.getByRole("alert").filter({ hasText: "You switched roles or accounts in another tab." }),
    ).toBeVisible({ timeout: 10_000 });
  });

  test("ignores an unknown account", async ({ page }) => {
    await asRole(page, "company", "no-such-company");
    await page.goto("/matches");
    await expect(page.getByText("No challenges yet.")).toBeVisible();
  });

  // Changed Dec 4: the second company and lab see their own seed conversations.
  test("the second company and a second lab see their own seed conversations", async ({ page }) => {
    await asRole(page, "company", "clause");
    await page.goto("/matches");
    const group = page.locator("main section").filter({ visible: true }).filter({ hasText: "obligation and deadline" });
    await expect(group.getByRole("link").filter({ hasText: "Language Technologies Lab" })).toContainText(
      "renewal and notice deadlines",
    );

    await asRole(page, "researcher", "ct-language");
    await page.goto("/matches");
    await expect(page.getByRole("listitem").filter({ hasText: "Meridian Health" })).toContainText(
      "Mostly they skip to the impression",
    );
  });
});
