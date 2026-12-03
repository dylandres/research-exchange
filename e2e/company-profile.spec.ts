import { asRole, expect, test } from "./fixtures";

// New Dec 3 (build plan #9b): companies have a profile that labs see before saying yes.
test.describe("Company Profile", () => {
  test("a lab opens it from New Matches and sees it read-only", async ({ page }) => {
    await asRole(page, "researcher");
    await page.goto("/challenges");
    await page.getByRole("link", { name: "Harbor Health Network" }).click();
    await expect(page).toHaveURL(/\/companies\/harbor$/);
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { name: "Harbor Health Network" })).toBeVisible();
    await expect(main).toContainText("runs primary care clinics in Brooklyn and Queens");
    await expect(main).toContainText("Nonprofit · 1,200 staff");
    await expect(main).toContainText("Grant-funded pilots up to $30k");
    await expect(main).toContainText("None yet. This would be their first research collaboration.");
    await expect(page.getByRole("button", { name: "Save Profile" })).toHaveCount(0);
  });

  test("a lab opens it from a conversation", async ({ page }) => {
    await asRole(page, "researcher");
    await page.goto("/matches/m1");
    await page.getByRole("link", { name: "View Company Profile" }).click();
    await expect(page).toHaveURL(/\/companies\/meridian$/);
    await expect(page.getByRole("main")).toContainText("A 2025 reader study with two NYC hospital radiology groups.");
  });

  test("the company edits and saves its own profile", async ({ page, db }) => {
    await page.goto("/challenges/new");
    await page.getByRole("navigation").getByRole("link", { name: "Company Profile" }).click();
    await expect(page).toHaveURL(/\/companies\/meridian$/);
    const save = page.getByRole("button", { name: "Save Profile" });
    await expect(save).toBeDisabled(); // nothing changed yet

    await page.locator("#about").fill("Meridian Health builds triage tools for screening radiology.");
    await page.locator("#stage").selectOption("Series A");
    await page.getByRole("button", { name: "Consulting" }).click();
    await save.click();
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();

    const [row] = await db.sql<{ about: string; stage: string; engagement_types: string[] }>(
      `SELECT about, stage, engagement_types FROM companies WHERE id = 'meridian'`,
    );
    expect(row).toEqual({
      about: "Meridian Health builds triage tools for screening radiology.",
      stage: "Series A",
      engagement_types: ["Pilot Project", "Sponsored Research", "Consulting"],
    });

    // The lab sees the change.
    await asRole(page, "researcher");
    await page.goto("/companies/meridian");
    await expect(page.getByRole("main")).toContainText("builds triage tools for screening radiology");
  });

  test("requires saying what the company does", async ({ page }) => {
    await page.goto("/companies/meridian");
    // Typing before the page hydrates is lost (flaky about 1 in 30 runs), so retry the typing until
    // the form reacts. The assertion itself is unchanged.
    await expect(async () => {
      await page.locator("#about").fill("  ");
      await expect(page.getByRole("button", { name: "Save Profile" })).toBeDisabled({ timeout: 1_000 });
    }).toPass();
  });

  test("another company sees it read-only", async ({ page }) => {
    await asRole(page, "company", "harbor");
    await page.goto("/companies/meridian");
    await expect(page.getByRole("heading", { name: "Meridian Health" })).toBeVisible();
    await expect(page.locator("#about")).toHaveCount(0);
  });

  test("an unknown company shows not found", async ({ page }) => {
    await page.goto("/companies/no-such-company");
    await expect(page.getByText(/could not be found|not found/i).first()).toBeVisible();
  });
});
