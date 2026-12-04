import { asRole, expect, test } from "./fixtures";
import type { Page } from "@playwright/test";

// New Dec 3: each side has its own accent color and a label, so the audience can tell which
// side a screen belongs to. Same components, same logo.
const activeLinkColor = (page: Page) =>
  page
    .getByRole("navigation")
    .locator('[aria-current="page"]')
    .evaluate((el) => getComputedStyle(el).color);
const logoColor = (page: Page) =>
  page
    .getByRole("link", { name: /Research\s*Exchange/ })
    .locator("span")
    .evaluate((el) => getComputedStyle(el).color);

test.describe("each side looks distinct", () => {
  test("labels the side and gives it its own accent", async ({ page }) => {
    await page.goto("/matches");
    const sidebar = page.locator("aside");
    await expect(sidebar.getByText("Company", { exact: true })).toBeVisible();
    const companyAccent = await activeLinkColor(page);
    const companyLogo = await logoColor(page);

    await page.getByRole("button", { name: "Researcher" }).click();
    await expect(page).toHaveURL(/\/challenges$/);
    await expect(sidebar.getByText("Researcher", { exact: true })).toBeVisible();
    const researcherAccent = await activeLinkColor(page);

    expect(companyAccent).toBe("rgb(179, 27, 27)");
    // Changed Dec 4: the researcher side is dark, so its accent text is a lighter indigo.
    expect(researcherAccent).toBe("rgb(165, 180, 252)");
    expect(await logoColor(page)).toBe(companyLogo); // the logo stays red on both sides
  });

  // New Dec 4: the researcher side is dark mode; the company side stays light.
  test("the researcher side is dark", async ({ page }) => {
    const background = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundColor);
    await page.goto("/matches");
    const companyBackground = await background("body");
    await asRole(page, "researcher");
    await page.goto("/challenges");
    await expect(page.getByRole("heading", { name: "New Matches", level: 1 })).toBeVisible();
    expect(await background("body")).toBe("rgb(15, 15, 18)");
    expect(companyBackground).not.toBe("rgb(15, 15, 18)");
    expect(await background("main section")).toBe("rgb(24, 24, 27)");
    expect(await page.locator("body").evaluate((el) => getComputedStyle(el).color)).toBe("rgb(244, 244, 245)");
  });

  test("required marks stay red on the researcher side", async ({ page }) => {
    const color = () =>
      page
        .locator('label[for="problem"] span, label[for="focus"] span')
        .first()
        .evaluate((el) => getComputedStyle(el).color);
    await page.goto("/challenges/new");
    const companyRed = await color();
    await asRole(page, "researcher");
    await page.goto("/labs/ct-applied-ai");
    await expect(page.locator('label[for="focus"] span')).toHaveText("*");
    expect(await color()).toBe(companyRed);
    expect(await color()).not.toBe(await activeLinkColor(page));
  });
});

test.describe("less clutter", () => {
  test("no promo card in the sidebar", async ({ page }) => {
    await page.goto("/challenges/new");
    await expect(page.getByText("Access world-class research talent")).toHaveCount(0);
    await asRole(page, "researcher");
    await page.goto("/challenges");
    await expect(page.getByText("Fund your lab's research")).toHaveCount(0);
  });

  test("match pages show a compact progress strip", async ({ page }) => {
    await page.goto("/matches/m1");
    const progress = page.getByRole("list", { name: "Progress" });
    await expect(progress.getByRole("listitem")).toHaveText([
      /Matched/,
      /Interested/,
      /Intro Call/,
      /Scoping/,
      /Project/,
    ]);
    // Only the intro call's status, not the explanation of every step.
    await expect(progress.getByText("Both sides meet for 30 minutes")).toHaveCount(0);
    await expect(progress.getByText("Not scheduled yet")).toBeVisible();
    // The full explanation stays on Submit.
    await page.goto("/challenges/new");
    await expect(page.getByText("Both sides meet for 30 minutes to discuss the problem.")).toBeVisible();
  });

  test("only shared areas use the accent on match pages", async ({ page }) => {
    await page.goto("/matches/m1");
    const summaryTag = page.locator("main section").first().getByText("Robustness", { exact: true });
    await expect(summaryTag).toHaveClass(/bg-zinc-100/);
    await expect(page.getByText("Medical Imaging", { exact: true }).last()).toHaveClass(/border-brand/);
  });
});
