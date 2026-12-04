import { asRole, expect, navBadge, test } from "./fixtures";

test.describe("home redirect", () => {
  test("sends a new visitor to the company's Submit screen", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/challenges\/new$/);
    await expect(page.getByRole("heading", { name: "Submit a Research Challenge" })).toBeVisible();
  });

  test("sends a researcher to New Matches", async ({ page }) => {
    await asRole(page, "researcher");
    await page.goto("/");
    await expect(page).toHaveURL(/\/challenges$/);
    await expect(page.getByRole("heading", { name: "New Matches", level: 1 })).toBeVisible();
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

// Behavior change (Dec 3): the sidebar only lists built screens, and each badge counts what
// needs the user, not every match.
test.describe("sidebar", () => {
  test("company sees New Challenge and My Challenges, with labs waiting on a reply", async ({ page }) => {
    await page.goto("/challenges/new");
    const nav = page.getByRole("navigation");
    // Changed Dec 3 (#9b): companies also get a Company Profile link.
    // Changed Dec 3 (#16 part D): both sides gained a Projects item.
    await expect(nav.getByRole("link")).toHaveText(["New Challenge", /^My Challenges/, "Projects", "Company Profile"]);
    await expect(nav.getByRole("link", { name: "New Challenge" })).toHaveAttribute("aria-current", "page");
    // Seed: Dr. Morgan said yes and is waiting, and Meridian's call with Dr. Okafor needs an answer
    // (changed Dec 4: m8 moved to Meridian).
    await expect(navBadge(page, "My Challenges")).toHaveText("2");
  });

  test("researcher sees New Matches, Conversations and Lab Profile, with unanswered challenges", async ({ page }) => {
    await asRole(page, "researcher");
    await page.goto("/challenges");
    const nav = page.getByRole("navigation");
    await expect(nav.getByRole("link")).toHaveText([/^New Matches/, "Conversations", "Projects", "Lab Profile"]);
    // Seed: one challenge the lab hasn't answered (changed Dec 4: smaller seed).
    await expect(navBadge(page, "New Matches")).toHaveText("1");
  });

  test("the company badge drops once the company sends an invite", async ({ page, db }) => {
    await db.sql(`UPDATE matches SET status = 'intro_scheduled' WHERE id = 'm1'`);
    await page.goto("/challenges/new");
    await expect(navBadge(page, "My Challenges")).toHaveCount(0);
  });

  test("nothing unbuilt is shown", async ({ page }) => {
    for (const role of ["company", "researcher"] as const) {
      await asRole(page, role);
      await page.goto("/");
      await expect(page.getByRole("navigation").getByRole("link").first()).toBeVisible();
      await expect(page.locator('[title="Not built yet"]')).toHaveCount(0);
      // Changed Dec 3: "Company Profile" (#9b) and "Projects" (#16 part D) are built now, so they
      // left this list.
      for (const label of ["Dashboard", "Messages", "Settings"]) {
        await expect(page.getByRole("navigation").getByText(label, { exact: true })).toHaveCount(0);
      }
      await expect(page.getByPlaceholder(/Search/)).toHaveCount(0);
    }
  });
});

test.describe("Header at projector size (1280×720)", () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  const pages = [
    ["company", "/challenges/new"],
    ["company", "/matches"],
    ["company", "/matches/m1"],
    ["company", "/labs/ct-applied-ai"],
    ["company", "/companies/meridian"],
    ["researcher", "/challenges"],
    ["researcher", "/matches"],
    ["researcher", "/matches/m1"],
    ["researcher", "/labs/ct-applied-ai"],
  ] as const;
  for (const [role, path] of pages) {
    test(`stays one row for the ${role} on ${path}`, async ({ page }) => {
      await asRole(page, role);
      await page.goto(path);
      const header = page.locator("header").filter({ visible: true }).first();
      await expect(header.getByRole("heading", { level: 1 })).toBeVisible();
      const box = await header.boundingBox();
      expect(box!.height).toBeLessThan(100);
    });
  }
});
