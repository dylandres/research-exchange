import { asRole, expect, navBadge, test } from "./fixtures";
import { formatDay, formatSlot } from "../lib/format.ts";
import { bookableDays, dayTimes, nextSlots } from "../lib/slots.ts";

// New Dec 3 (build plan #3): the lab accepts an intro-call invite or asks for another time.
const [first, second] = nextSlots(new Date());

async function inviteM1(db: { sql: (t: string, p?: unknown[]) => Promise<unknown[]> }, startsAt = first) {
  await db.sql(`INSERT INTO intro_invites (match_id, starts_at) VALUES ('m1', $1)`, [startsAt]);
  await db.sql(`UPDATE matches SET status = 'intro_scheduled' WHERE id = 'm1'`);
}

test.describe("Answering an intro-call invite (researcher)", () => {
  test.beforeEach(async ({ page }) => {
    await asRole(page, "researcher");
  });

  test("shows the invite with Accept and Suggest another time, and counts it", async ({ page, db }) => {
    await inviteM1(db);
    await page.goto("/matches/m1");
    await expect(page.getByRole("status").filter({ hasText: "proposed" })).toContainText(
      `Dylan proposed ${formatSlot(first)}`,
    );
    await expect(page.getByRole("button", { name: "Accept" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Suggest another time" })).toBeVisible();
    await expect(navBadge(page, "Conversations")).toHaveText("1");
  });

  test("accepting books the call for both sides, live", async ({ page, db, browser }) => {
    await inviteM1(db);
    const company = await browser.newContext();
    const companyPage = await company.newPage();
    await companyPage.goto("/matches/m1");
    await expect(companyPage.getByRole("status").filter({ hasText: "Invite sent for" })).toContainText(
      "Waiting for Dr. Morgan to accept",
    );

    await page.goto("/matches/m1");
    await page.getByRole("button", { name: "Accept" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Intro call booked" })).toContainText(formatSlot(first));
    await expect(page.getByText(`Accepted the intro call: ${formatSlot(first)}`)).toBeVisible();
    await expect(navBadge(page, "Conversations")).toHaveCount(0);

    // Saved: the invite is accepted and the reply is in the chat as the researcher.
    await expect
      .poll(
        async () =>
          (await db.sql<{ status: string }>(`SELECT status FROM intro_invites WHERE match_id = 'm1'`))[0]?.status,
      )
      .toBe("accepted");
    const [reply] = await db.sql<{ sender: string }>(
      `SELECT sender FROM messages WHERE body LIKE 'Accepted the intro call%'`,
    );
    expect(reply.sender).toBe("researcher");

    // The company sees it without reloading.
    await expect(companyPage.getByRole("status").filter({ hasText: "Intro call booked" })).toContainText(
      formatSlot(first),
      { timeout: 10_000 },
    );
    await expect(companyPage.getByText(`Booked for ${formatSlot(first)}`)).toBeVisible();
    await companyPage.goto("/matches");
    await expect(companyPage.getByRole("link").filter({ hasText: "Applied AI Lab" })).toContainText(
      "Intro call booked",
    );
    await company.close();
  });

  test("suggesting another time lets the company send a new invite", async ({ page, db, browser }) => {
    await inviteM1(db);
    await page.goto("/matches/m1");
    await page.getByRole("button", { name: "Suggest another time" }).click();
    await expect(page.getByText("You asked for another time. Dylan will propose a new one here.")).toBeVisible();
    await expect(page.getByText(`Could we find another time than ${formatSlot(first)}?`)).toBeVisible();

    const company = await browser.newContext();
    const companyPage = await company.newPage();
    await companyPage.goto("/matches/m1");
    await expect(companyPage.getByText("Dr. Morgan asked for another time. Pick a new one.")).toBeVisible();
    // m1 now waits on the company again (it was 0 while the invite was pending).
    await expect(navBadge(companyPage, "My Challenges")).toHaveText("1");
    await companyPage.goto("/matches");
    await expect(companyPage.getByRole("link").filter({ hasText: "Applied AI Lab" })).toContainText(
      "New time requested",
    );
    await companyPage.goto("/matches/m1");
    await companyPage.getByRole("radio").nth(1).click();
    await companyPage.getByRole("button", { name: "Send Invite" }).click();
    await expect(companyPage.getByRole("status").filter({ hasText: "Invite sent for" })).toContainText(
      formatSlot(second),
    );

    // The researcher gets the new invite live and can accept it.
    await expect(page.getByRole("status").filter({ hasText: "proposed" })).toContainText(formatSlot(second), {
      timeout: 10_000,
    });
    await page.getByRole("button", { name: "Accept" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Intro call booked" })).toContainText(formatSlot(second));
    const rows = await db.sql<{ status: string }>(
      `SELECT status FROM intro_invites WHERE match_id = 'm1' ORDER BY created_at`,
    );
    expect(rows.map((r) => r.status)).toEqual(["declined", "accepted"]);
    await company.close();
  });

  test("only the latest invite can be answered", async ({ page, db }) => {
    await inviteM1(db, first);
    await db.sql(
      `INSERT INTO intro_invites (match_id, starts_at, created_at) VALUES ('m1', $1, now() + interval '1 second')`,
      [second],
    );
    await page.goto("/matches/m1");
    await expect(page.getByRole("status").filter({ hasText: "proposed" })).toContainText(formatSlot(second));
    await page.getByRole("button", { name: "Accept" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Intro call booked" })).toBeVisible();
    await expect
      .poll(async () =>
        (
          await db.sql<{ status: string }>(`SELECT status FROM intro_invites WHERE match_id = 'm1' ORDER BY created_at`)
        ).map((r) => r.status),
      )
      .toEqual(["pending", "accepted"]);
  });
});

test("the company can't answer its own invite", async ({ page, db }) => {
  await inviteM1(db);
  await page.goto("/matches/m1");
  await expect(page.getByRole("status").filter({ hasText: "Invite sent for" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Accept" })).toHaveCount(0);
  await expect(page.getByRole("radio")).toHaveCount(0);
});

// New Dec 3 (build plan #12c): pick any weekday time in the next two weeks, not just the three suggestions.
test.describe("Calendar picker (company)", () => {
  test("books a picked day and time, and the lab sees exactly that time", async ({ page, db, browser }) => {
    const day = bookableDays(new Date())[1];
    const time = dayTimes(day)[1]; // 9:30 AM New York time
    await page.goto("/matches/m1");
    await page.getByRole("button", { name: "Pick another day and time" }).click();
    const days = page.getByRole("group", { name: "Day" }).getByRole("button");
    await expect(days).toHaveCount(bookableDays(new Date()).length);
    await expect(page.getByLabel("Time", { exact: true })).toBeDisabled();

    await page.getByRole("button", { name: formatDay(time), exact: true }).click();
    await expect(page.getByLabel("Time", { exact: true }).locator("option")).toHaveCount(17); // placeholder + 16 half hours
    await page.getByLabel("Time", { exact: true }).selectOption(time);
    await page.getByRole("button", { name: "Send Invite" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Invite sent for" })).toContainText(formatSlot(time));

    await expect
      .poll(async () =>
        (await db.sql<{ starts_at: Date }>(`SELECT starts_at FROM intro_invites WHERE match_id = 'm1'`)).map((r) =>
          r.starts_at.toISOString(),
        ),
      )
      .toEqual([time]);

    const lab = await browser.newContext();
    const labPage = await lab.newPage();
    await asRole(labPage, "researcher");
    await labPage.goto("/matches/m1");
    await expect(labPage.getByRole("status").filter({ hasText: "proposed" })).toContainText(formatSlot(time));
    await lab.close();
  });

  test("lists only weekdays", async ({ page }) => {
    await page.goto("/matches/m1");
    await page.getByRole("button", { name: "Pick another day and time" }).click();
    const labels = await page
      .getByRole("group", { name: "Day" })
      .getByRole("button")
      .evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")));
    expect(labels.some((l) => /^(Sat|Sun)/.test(l ?? ""))).toBe(false);
  });
});
