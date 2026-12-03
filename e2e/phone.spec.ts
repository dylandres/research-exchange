import { asRole, expect, test } from "./fixtures";

// New Dec 3 (build plan #12b): at phone width the sidebar becomes a top bar and no page
// scrolls sideways.
test.use({ viewport: { width: 390, height: 844 } });

const pages = {
  company: ["/challenges/new", "/matches", "/matches/m1", "/companies/meridian", "/labs/ct-applied-ai", "/admin"],
  researcher: ["/challenges", "/matches", "/matches/m1", "/labs/ct-applied-ai", "/companies/meridian"],
} as const;

for (const [role, paths] of Object.entries(pages) as [keyof typeof pages, readonly string[]][]) {
  test(`${role} pages fit a phone screen`, async ({ page }) => {
    await asRole(page, role);
    for (const path of paths) {
      await page.goto(path);
      await expect(page.locator("h1")).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
    }
  });
}

test("the nav sits above the page on a phone", async ({ page }) => {
  await page.goto("/challenges/new");
  const nav = page.getByRole("navigation").filter({ visible: true });
  const header = page.locator("header").filter({ visible: true });
  const navBox = await nav.boundingBox();
  const headerBox = await header.boundingBox();
  expect(navBox!.y + navBox!.height).toBeLessThanOrEqual(headerBox!.y);
  await nav.getByRole("link", { name: "My Challenges" }).click();
  await expect(page).toHaveURL(/\/matches$/);
});
