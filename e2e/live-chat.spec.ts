import { asRole, expect, navBadge, test, submitIntake } from "./fixtures";
import { formatSlot } from "../lib/format.ts";
import { nextSlots } from "../lib/slots.ts";

// New Dec 3: an open conversation picks up the other side's messages without a reload.
test("each side sees the other's messages without reloading", async ({ page, browser, db }) => {
  // Two browser sessions (like a normal and an incognito window), one per role.
  await page.goto("/matches/m1");
  const lab = await browser.newContext();
  const labPage = await lab.newPage();
  await asRole(labPage, "researcher");
  await labPage.goto("/matches/m1");

  await labPage.getByPlaceholder(/Write a message/).fill("Live from the lab");
  await labPage.keyboard.press("Enter");
  await expect
    .poll(async () => (await db.sql(`SELECT id FROM messages WHERE body = 'Live from the lab'`)).length)
    .toBe(1);
  await expect(page.getByText("Live from the lab")).toBeVisible({ timeout: 10_000 });

  await page.getByPlaceholder(/Write a message/).fill("Live from the company");
  await page.keyboard.press("Enter");
  await expect(labPage.getByText("Live from the company")).toBeVisible({ timeout: 10_000 });
  await lab.close();
});

test("keeps a half-written message while new ones arrive", async ({ page, browser }) => {
  await page.goto("/matches/m1");
  await page.getByPlaceholder(/Write a message/).fill("Still typing");

  const lab = await browser.newContext();
  const labPage = await lab.newPage();
  await asRole(labPage, "researcher");
  await labPage.goto("/matches/m1");
  await labPage.getByPlaceholder(/Write a message/).fill("New from the lab");
  await labPage.keyboard.press("Enter");

  await expect(page.getByText("New from the lab")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByPlaceholder(/Write a message/)).toHaveValue("Still typing");
  await lab.close();
});

// Tabs in one browser share the role cookie. A tab whose role was switched elsewhere stops
// instead of sending as the wrong side.
test("stops a tab whose role was switched in another tab", async ({ page, db }) => {
  await page.goto("/matches/m1");
  await expect(page.getByPlaceholder(/Write a message/)).toBeVisible();

  const other = await page.context().newPage();
  await other.goto("/challenges/new");
  await other.getByRole("button", { name: "Researcher" }).click();
  await expect(other).toHaveURL(/\/challenges$/);

  await expect(
    page.getByRole("alert").filter({ hasText: "You switched roles or accounts in another tab." }),
  ).toBeVisible({ timeout: 10_000 });
  // Changed Dec 3 (#10): the richer seed data has company messages on other matches, so check m1 only.
  expect(await db.sql(`SELECT id FROM messages WHERE sender = 'company' AND match_id = 'm1'`)).toHaveLength(0);

  await page.getByRole("button", { name: "Reload" }).click();
  await expect(page.getByRole("heading", { name: "Conversation", level: 1 })).toBeVisible();
});

// Live updates cover every page, not just the chat (Dec 3).
test("the company sees a lab say yes without reloading", async ({ page, browser }) => {
  await page.goto("/challenges/new");
  await page.locator("#problem").fill("Explain each alert to radiologists");
  await submitIntake(page);
  await expect(page.getByRole("status")).toContainText("Challenge submitted");
  await page.getByRole("navigation").getByRole("link", { name: "My Challenges" }).click();
  const row = page
    .locator("main section")
    .filter({ has: page.getByRole("heading", { name: "Explain each alert to radiologists" }) })
    .getByRole("link")
    .filter({ hasText: "Applied AI Lab" });
  await expect(row).toContainText("Notified");
  await expect(navBadge(page, "My Challenges")).toHaveText("2");

  const lab = await browser.newContext();
  const labPage = await lab.newPage();
  await asRole(labPage, "researcher");
  await labPage.goto("/challenges");
  await labPage
    .getByRole("listitem")
    .filter({ hasText: "Explain each alert to radiologists" })
    .getByRole("button", { name: "Express Interest" })
    .click();

  await expect(row).toContainText("Interested", { timeout: 10_000 });
  await expect(navBadge(page, "My Challenges")).toHaveText("3");
  await lab.close();
});

test("the lab sees a new challenge without reloading", async ({ page, browser }) => {
  await asRole(page, "researcher");
  await page.goto("/challenges");
  await expect(navBadge(page, "New Matches")).toHaveText("1");

  const company = await browser.newContext();
  const companyPage = await company.newPage();
  await companyPage.goto("/challenges/new");
  await companyPage.locator("#problem").fill("Explain each alert to radiologists");
  await submitIntake(companyPage);
  await expect(companyPage.getByRole("status")).toContainText("Challenge submitted");

  await expect(page.getByText("Explain each alert to radiologists")).toBeVisible({ timeout: 10_000 });
  await expect(navBadge(page, "New Matches")).toHaveText("2");
  await company.close();
});

test("the lab sees an intro-call invite without reloading", async ({ page, browser }) => {
  const [first] = nextSlots(new Date());
  await asRole(page, "researcher");
  await page.goto("/matches/m1");
  await expect(page.getByText(/No call proposed yet/)).toBeVisible();

  const company = await browser.newContext();
  const companyPage = await company.newPage();
  await companyPage.goto("/matches/m1");
  await companyPage.getByRole("radio").first().click();
  await companyPage.getByRole("button", { name: "Send Invite" }).click();
  await expect(companyPage.getByRole("status")).toContainText("Invite sent for");

  await expect(page.getByRole("status")).toContainText(`Dylan proposed ${formatSlot(first)}`, { timeout: 10_000 });
  await expect(page.getByText(`Intro call invite: ${formatSlot(first)}`)).toBeVisible();
  await expect(page.getByRole("list", { name: "Progress" }).locator('[aria-current="step"]')).toContainText(
    "Intro Call",
  );

  await page.getByRole("main").getByRole("link", { name: "Conversations" }).click();
  await expect(page.getByRole("main").getByRole("link").first()).toContainText("Intro call invite received");
  await company.close();
});

// New Dec 4, for the demo recording: every chat message shows the same fixed date and time.
test("chat messages show a fixed date and time", async ({ page, db }) => {
  await page.goto("/matches/m8");
  await page.getByPlaceholder(/Write a message/).fill("Fixed time check");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect
    .poll(async () => (await db.sql(`SELECT 1 FROM messages WHERE body = 'Fixed time check'`)).length)
    .toBe(1);
  await page.reload();
  const chat = page.getByRole("main");
  await expect(chat.getByText("Thu, Dec 3", { exact: true })).toHaveCount(1);
  // The two seed messages and the new one.
  await expect(chat.getByText("11:04 PM", { exact: true })).toHaveCount(3);
});
