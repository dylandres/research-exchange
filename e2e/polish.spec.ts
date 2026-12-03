import { expect, test } from "./fixtures";

// New Dec 3 (build plan #12): a friendly 404, an app icon and a link preview image.

test("an unknown page says so and links home", async ({ page }) => {
  await page.goto("/no-such-page");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  // The sidebar stays, so you can carry on from here.
  await expect(page.getByRole("navigation").filter({ visible: true })).toBeVisible();
  await page.getByRole("link", { name: "Go to your home screen" }).click();
  await expect(page).toHaveURL(/\/challenges\/new$/);
});

test("pages have an icon and a link preview image", async ({ page, request }) => {
  await page.goto("/challenges/new");
  const icon = await page.locator('link[rel="icon"]').first().getAttribute("href");
  expect(icon).toContain("/icon.svg");
  const og = await page.locator('meta[property="og:image"]').first().getAttribute("content");
  // Shared links must point at the real site, never at localhost.
  expect(og).toMatch(/^https:\/\/[^/]+\/opengraph-image/);

  const image = await request.get(new URL(og!).pathname);
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toBe("image/png");
});

// New Dec 3 (build plan #12): pages stream in behind skeleton cards shaped like the page,
// not a "Loading..." line.
test("pages load behind skeleton cards", async ({ request }) => {
  for (const [path, label] of [
    ["/challenges/new", "Loading form"],
    ["/matches", "Loading matches"],
    ["/matches/m1", "Loading match"],
    ["/labs/ct-applied-ai", "Loading lab"],
    ["/companies/meridian", "Loading company"],
  ]) {
    const html = await (await request.get(path)).text();
    expect(html, path).toContain(`aria-label="${label}"`);
    expect(html, path).not.toContain(`${label}...`);
  }
});
