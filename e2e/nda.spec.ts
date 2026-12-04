import type { Page } from "@playwright/test";
import { asRole, expect, navBadge, test } from "./fixtures";

// New Dec 3 (build plan #16 part B): in scoping, both sides sign a mutual NDA, then the company
// shares data details that only this lab sees.

const nda = (page: Page) => page.getByRole("region", { name: "NDA" });
const dataCard = (page: Page) => page.getByRole("region", { name: "Data details" });

async function sign(page: Page) {
  await expect(async () => {
    await nda(page).getByRole("checkbox", { name: "I agree to the NDA above." }).check({ timeout: 1_000 });
    await expect(nda(page).getByRole("button", { name: "Sign NDA" })).toBeEnabled({ timeout: 1_000 });
  }).toPass();
  await nda(page).getByRole("button", { name: "Sign NDA" }).click();
}

test("there's no NDA before both sides continue", async ({ page }) => {
  await page.goto("/matches/m1");
  await expect(page.getByRole("heading", { name: "Applied AI Lab" })).toBeVisible();
  await expect(nda(page)).toHaveCount(0);
});

test.describe("in scoping", () => {
  test.beforeEach(async ({ db }) => {
    await db.sql(`UPDATE matches SET status = 'scoping' WHERE id = 'm1'`);
  });

  test("signing needs the box ticked and a name", async ({ page }) => {
    await page.goto("/matches/m1");
    const button = nda(page).getByRole("button", { name: "Sign NDA" });
    await expect(button).toBeDisabled();
    await expect(nda(page).getByLabel("Your name")).toHaveValue("Dylan Andres");
    // Retry the first click until the page has hydrated (a click before that is lost).
    await expect(async () => {
      await nda(page).getByRole("checkbox", { name: "I agree to the NDA above." }).check({ timeout: 1_000 });
      await expect(button).toBeEnabled({ timeout: 1_000 });
    }).toPass();
    await nda(page).getByLabel("Your name").fill(" ");
    await expect(button).toBeDisabled();
  });

  test("both sign, then the company shares data details only this lab sees", async ({ page, browser, db }) => {
    await page.goto("/matches/m1");
    await expect(navBadge(page, "My Challenges")).toHaveText("2");
    await expect(dataCard(page)).toContainText("Unlocks once you both sign the NDA");
    await sign(page);
    await expect(nda(page).getByRole("status")).toHaveText("You signed. Waiting for Dr. Morgan to sign.");
    await expect(page.getByText("Signed the NDA as Dylan Andres.")).toBeVisible();

    const lab = await browser.newContext();
    const labPage = await lab.newPage();
    await asRole(labPage, "researcher");
    await labPage.goto("/matches");
    await expect(labPage.getByRole("listitem").filter({ hasText: "false positives" })).toContainText("Sign the NDA");
    await expect(navBadge(labPage, "Conversations")).toHaveText("1");
    await labPage.goto("/matches/m1");
    await expect(nda(labPage)).toContainText("Signed by Dylan Andres");
    await sign(labPage);
    await expect(dataCard(labPage)).toContainText("Dylan hasn't shared data details yet.");
    await expect(labPage.getByText("The NDA is signed. You can discuss data details here.")).toBeVisible();

    // The company sees the lab's signature live, and the data form unlocks.
    await expect(nda(page)).toContainText("Signed by Dr. Alex Morgan", { timeout: 10_000 });
    // Once both signed, the terms fold away behind "Read the terms".
    await expect(nda(page).getByText("Each side keeps the other's confidential information")).toBeHidden();
    await nda(page).getByText("Read the terms").click();
    await expect(nda(page).getByText("Each side keeps the other's confidential information")).toBeVisible();
    await dataCard(page).getByLabel("What data exists").fill("10k labeled chest X-rays from 3 sites");
    await dataCard(page).getByLabel("How it's accessed").fill("A workspace in our cloud");
    await dataCard(page).getByRole("button", { name: "Save Data Details" }).click();
    await expect(dataCard(page).getByRole("status")).toHaveText("Saved");

    await expect(dataCard(labPage)).toContainText("10k labeled chest X-rays from 3 sites", { timeout: 10_000 });
    await expect(dataCard(labPage)).toContainText("A workspace in our cloud");
    await expect(dataCard(labPage).getByRole("button")).toHaveCount(0);

    expect(await db.sql(`SELECT side, name FROM nda_signatures WHERE match_id = 'm1' ORDER BY side`)).toEqual([
      { side: "company", name: "Dylan Andres" },
      { side: "researcher", name: "Dr. Alex Morgan" },
    ]);
    expect(await db.sql(`SELECT data_what, data_access FROM matches WHERE id = 'm1'`)).toEqual([
      { data_what: "10k labeled chest X-rays from 3 sites", data_access: "A workspace in our cloud" },
    ]);
    await lab.close();
  });

  test("another lab can't see the NDA or data details", async ({ page, db }) => {
    await db.sql(`UPDATE matches SET data_what = 'Secret sample' WHERE id = 'm1'`);
    await asRole(page, "researcher", "nyu-med-imaging");
    await page.goto("/matches/m1");
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await expect(page.getByText("Secret sample")).toHaveCount(0);
  });
});
