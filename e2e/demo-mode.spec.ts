import { asRole, expect, test, submitIntake } from "./fixtures";
import type { Page } from "@playwright/test";

// New Dec 3 (build plan #4): demo mode tags everything done while presenting, and Reset demo
// undoes it without touching real activity.
const banner = (page: Page) => page.getByRole("region", { name: "Demo mode" });

async function startDemo(page: Page) {
  await page.getByRole("button", { name: /Switch account/ }).click();
  await page.getByRole("menuitem", { name: /Start demo mode/ }).click();
  await expect(banner(page)).toBeVisible();
}

async function resetDemo(page: Page) {
  await banner(page).getByRole("button", { name: "Reset demo" }).click();
  await banner(page).getByRole("button", { name: "Yes, reset" }).click();
  await expect(banner(page).getByRole("status")).toHaveText("Demo reset");
}

test.describe("Demo mode", () => {
  test("is off by default and shows a banner once started", async ({ page }) => {
    await page.goto("/challenges/new");
    await expect(banner(page)).toHaveCount(0);
    await startDemo(page);
    await page.goto("/matches");
    await expect(banner(page)).toBeVisible(); // on every page
    await banner(page).getByRole("button", { name: "Exit demo mode" }).click();
    await expect(banner(page)).toHaveCount(0);
  });

  test("reset removes a challenge submitted during the demo", async ({ page, db }) => {
    await page.goto("/challenges/new");
    await startDemo(page);
    await page.locator("#problem").fill("Demo challenge to reset");
    await submitIntake(page);
    await expect(page.getByRole("status")).toContainText("Challenge submitted");
    const [saved] = await db.sql<{ source: string }>(
      `SELECT source FROM challenges WHERE title = 'Demo challenge to reset'`,
    );
    expect(saved.source).toBe("demo");

    await resetDemo(page);
    expect(await db.sql(`SELECT 1 FROM challenges WHERE title = 'Demo challenge to reset'`)).toHaveLength(0);
    // Changed Dec 4: the seed now has 3 challenges and 5 matches.
    expect(await db.sql(`SELECT 1 FROM challenges`)).toHaveLength(3);
    expect(await db.sql(`SELECT 1 FROM matches`)).toHaveLength(5);
  });

  test("reset undoes a yes, a message, an invite answer and a profile edit", async ({ page, db }) => {
    await asRole(page, "researcher");
    await page.goto("/challenges");
    await startDemo(page);

    // Say yes to Clause AI's challenge (m4) and send a message.
    await page
      .getByRole("listitem")
      .filter({ has: page.getByText(/obligation and deadline/) })
      .filter({ hasText: "% match" })
      .getByRole("button", { name: "Express Interest" })
      .click();
    await expect
      .poll(async () => (await db.sql<{ status: string }>(`SELECT status FROM matches WHERE id = 'm4'`))[0].status)
      .toBe("interested");
    await page.goto("/matches/m4");
    await page.getByPlaceholder(/Write a message/).fill("Demo hello");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect.poll(async () => (await db.sql(`SELECT 1 FROM messages WHERE body = 'Demo hello'`)).length).toBe(1);

    // Edit the lab profile.
    await page.goto("/labs/ct-applied-ai");
    await page.locator("#focus").fill("Demo focus");
    await page.getByRole("button", { name: "Save Profile" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();

    await resetDemo(page);
    const [m4] = await db.sql<{ status: string; interested_at: string | null }>(
      `SELECT status, interested_at FROM matches WHERE id = 'm4'`,
    );
    expect(m4).toEqual({ status: "notified", interested_at: null });
    expect(await db.sql(`SELECT 1 FROM messages WHERE body = 'Demo hello'`)).toHaveLength(0);
    const [lab] = await db.sql<{ focus: string; areas: string[] }>(
      `SELECT focus, areas FROM labs WHERE id = 'ct-applied-ai'`,
    );
    expect(lab.focus).not.toBe("Demo focus");
    expect(lab.areas).toContain("Robustness");
  });

  test("reset undoes an accepted invite but keeps the invite made before the demo", async ({ page, db }) => {
    await db.sql(
      `INSERT INTO intro_invites (id, match_id, starts_at) VALUES ('live-invite', 'm1', now() + interval '2 days')`,
    );
    await db.sql(`UPDATE matches SET status = 'intro_scheduled' WHERE id = 'm1'`);
    await asRole(page, "researcher");
    await page.goto("/matches/m1");
    await startDemo(page);
    await page.getByRole("button", { name: "Accept" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Intro call booked" })).toBeVisible();

    await resetDemo(page);
    const [invite] = await db.sql<{ status: string; responded_at: string | null }>(
      `SELECT status, responded_at FROM intro_invites WHERE id = 'live-invite'`,
    );
    expect(invite).toEqual({ status: "pending", responded_at: null });
    expect(await db.sql(`SELECT 1 FROM messages WHERE body LIKE 'Accepted the intro call%'`)).toHaveLength(0);
    const [m1] = await db.sql<{ status: string }>(`SELECT status FROM matches WHERE id = 'm1'`);
    expect(m1.status).toBe("intro_scheduled");
  });

  test("keeps real activity from outside demo mode", async ({ page, db }) => {
    await page.goto("/matches/m1");
    await page.getByPlaceholder(/Write a message/).fill("Real message before the demo");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect
      .poll(async () => (await db.sql(`SELECT 1 FROM messages WHERE body = 'Real message before the demo'`)).length)
      .toBe(1);

    await startDemo(page);
    await page.getByPlaceholder(/Write a message/).fill("Demo message");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect.poll(async () => (await db.sql(`SELECT 1 FROM messages WHERE body = 'Demo message'`)).length).toBe(1);

    await resetDemo(page);
    expect(await db.sql(`SELECT 1 FROM messages WHERE body = 'Real message before the demo'`)).toHaveLength(1);
    expect(await db.sql(`SELECT 1 FROM messages WHERE body = 'Demo message'`)).toHaveLength(0);
  });

  test("reset asks once more and can be cancelled", async ({ page }) => {
    await page.goto("/matches");
    await startDemo(page);
    await banner(page).getByRole("button", { name: "Reset demo" }).click();
    await banner(page).getByRole("button", { name: "Cancel" }).click();
    await expect(banner(page).getByRole("button", { name: "Reset demo" })).toBeVisible();
  });

  // New Dec 3: choosing "Start demo mode" closes the account menu, so it can't cover the page.
  test("starting demo mode closes the account menu", async ({ page }) => {
    await page.goto("/challenges/new");
    await startDemo(page);
    await expect(page.getByRole("menu")).toHaveCount(0);
  });
});
