import { asRole, expect, test } from "./fixtures";
import { formatSlot } from "../lib/format.ts";
import { nextSlots } from "../lib/slots.ts";

// The researcher's side of a match (new Dec 3; it used to be a "not built" note).
test.describe("Conversations (researcher)", () => {
  test.beforeEach(async ({ page }) => {
    await asRole(page, "researcher");
  });

  test("lists the challenges the lab said yes to", async ({ page }) => {
    await page.goto("/matches");
    await expect(page.getByRole("heading", { name: "Conversations", level: 1 })).toBeVisible();
    const rows = page.getByRole("main").getByRole("link");
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText("How can we reduce false positives in medical imaging models?");
    await expect(rows.first()).toContainText("Meridian Health");
    await expect(rows.first()).toContainText("You said yes");
    await expect(rows.first()).toContainText("Hi Dylan, I saw your challenge");
  });

  test("labels each row as a challenge and a conversation", async ({ page }) => {
    await page.goto("/matches");
    await expect(page.getByText("Challenges you said yes to · 1")).toBeVisible();
    const row = page.getByRole("main").getByRole("link").first();
    await expect(row).toContainText("Challenge from Meridian Health");
    await expect(row).toContainText("Conversation with Dylan Andres");
  });

  test("shows the company's challenge and the chat from the lab's side", async ({ page }) => {
    await page.goto("/matches/m1");
    await expect(page.getByRole("heading", { name: "Conversation", level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: /reduce false positives/ })).toBeVisible();
    await expect(page.getByText("Meridian Health").first()).toBeVisible();
    const challenge = page.locator("section").filter({ has: page.getByRole("heading", { name: "The challenge" }) });
    await expect(challenge).toContainText("False positives < 40%");
    await expect(challenge).toContainText("12-week pilot");
    await expect(challenge).toContainText("Model Interpretability");
    await expect(page.getByText("You said yes to this challenge")).toBeVisible();
    await expect(page.getByText("Dylan Andres", { exact: true }).filter({ visible: true }).last()).toBeVisible();
    // The lab's own message is on its side.
    await expect(page.getByText(/I saw your challenge on reducing false positives/)).toHaveClass(/self-end/);
    await expect(page.getByText("No call proposed yet.", { exact: false })).toBeVisible();
    await expect(page.getByRole("button", { name: "Schedule Intro Call" })).toHaveCount(0);
  });

  test("saves the lab's replies as the researcher", async ({ page, db }) => {
    await page.goto("/matches/m1");
    await page.getByRole("button", { name: "Share relevant work" }).click();
    await page.getByPlaceholder("Write a message to Dylan...").fill("Here is our 2025 screening paper.");
    await page.keyboard.press("Enter");
    await expect(page.getByText("Here is our 2025 screening paper.")).toBeVisible();
    await expect
      .poll(async () => db.sql(`SELECT sender FROM messages WHERE body = $1`, ["Here is our 2025 screening paper."]))
      .toEqual([{ sender: "researcher" }]);
  });

  test("shows the company's intro-call invite", async ({ page, db }) => {
    const [first] = nextSlots(new Date());
    await asRole(page, "company");
    await page.goto("/matches/m1");
    await page.getByRole("radio").first().click();
    await page.getByRole("button", { name: "Send Invite" }).click();
    await expect(page.getByRole("status")).toContainText("Invite sent for");
    await expect.poll(async () => (await db.sql(`SELECT id FROM intro_invites WHERE match_id = 'm1'`)).length).toBe(1);

    await asRole(page, "researcher");
    await page.reload();
    await expect(page.getByRole("status")).toContainText(`Dylan proposed ${formatSlot(first)}`);
    await expect(page.getByRole("list", { name: "Progress" }).locator('[aria-current="step"]')).toContainText(
      "Intro Call",
    );
  });

  test("keeps an unanswered challenge locked", async ({ page }) => {
    await page.goto("/matches/m4");
    // Changed Dec 3: the "Not answered yet" pill is gone; the chat banner says it.
    await expect(page.getByText("You haven't answered this challenge yet")).toBeVisible();
    await expect(page.getByPlaceholder(/Write a message/)).toHaveCount(0);
    await page.getByRole("main").getByRole("link", { name: "New Matches" }).click();
    await expect(page).toHaveURL(/\/challenges$/);
  });

  test("can't open another lab's match", async ({ page }) => {
    await page.goto("/matches/m2"); // NYU's match, not Dr. Morgan's.
    await expect(page.getByText(/could not be found|not found/i).first()).toBeVisible();
  });

  test("says so when there are no conversations", async ({ page, db }) => {
    await db.sql(`UPDATE matches SET status = 'notified' WHERE lab_id = 'ct-applied-ai'`);
    await page.goto("/matches");
    await expect(page.getByText("No conversations yet.")).toBeVisible();
  });
});
