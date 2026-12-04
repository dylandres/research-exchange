import { asRole, expect, test, submitIntake } from "./fixtures";
import { formatSlot } from "../lib/format.ts";
import { nextSlots } from "../lib/slots.ts";

test.describe("Match Details (company)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/matches/m1");
  });

  test("shows the lab that expressed interest and why it matched", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "Applied AI Lab" })).toBeVisible();
    await expect(page.getByText("90% match")).toBeVisible();
    // Changed Dec 3: the status pill is gone; the chat banner and progress strip say where it stands.
    await expect(page.getByText("Dr. Morgan expressed interest in your challenge")).toBeVisible();
    await expect(page.getByText("Dr. Morgan expressed interest in your challenge")).toBeVisible();
    await expect(page.getByText(/I saw your challenge on reducing false positives/)).toBeVisible();

    const why = page.locator("section").filter({ hasText: "Why this is a strong match" });
    await expect(why).toContainText("Shared research areas");
    await expect(why).toContainText("Calibrated screening models");
    await expect(why).toContainText("1 PhD student and 20% PI time");
    await expect(page.getByText("Not scheduled yet")).toBeVisible();
  });

  test("saves chat messages", async ({ page, db }) => {
    // Changed Dec 3 (#12d): a quick reply fills in a full draft instead of its own label.
    await page.getByRole("button", { name: "Ask about approach" }).click();
    await expect(page.getByPlaceholder(/Write a message/)).toHaveValue(
      /^Hi Dr\. Morgan, how would your lab approach "How can we reduce false positives in medical imaging models"\?/,
    );
    await page.getByPlaceholder(/Write a message/).fill("Could we start in January?");
    await page.keyboard.press("Enter");
    await expect(page.getByText("Could we start in January?")).toBeVisible();
    await expect(page.getByPlaceholder(/Write a message/)).toHaveValue("");

    await expect
      .poll(async () => db.sql(`SELECT sender FROM messages WHERE body = $1`, ["Could we start in January?"]))
      .toEqual([{ sender: "company" }]);

    await page.reload();
    await expect(page.getByText("Could we start in January?")).toBeVisible();
  });

  test("does not send an empty message", async ({ page }) => {
    await expect(page.getByRole("button", { name: "Send message" })).toBeDisabled();
    await page.getByPlaceholder(/Write a message/).fill("   ");
    await expect(page.getByRole("button", { name: "Send message" })).toBeDisabled();
  });

  test("offers the next three business days, never past times", async ({ page }) => {
    // Behavior change (Dec 2): times used to be fixed seed rows (Nov 24-30), now always ahead.
    const expected = nextSlots(new Date()).map(formatSlot);
    const radios = page.getByRole("radio");
    await expect(radios).toHaveCount(3);
    for (const [i, label] of expected.entries()) {
      const [day, time] = label.replace(" ET", "").split(/, (?=\d{1,2}:)/);
      await expect(radios.nth(i)).toContainText(day);
      await expect(radios.nth(i)).toContainText(time);
    }
  });

  test("saves an intro-call invite and posts it in the chat", async ({ page, db }) => {
    const [, second] = nextSlots(new Date());
    const label = formatSlot(second);
    const day = label.split(/, (?=\d{1,2}:)/)[0];
    const sendInvite = page.getByRole("button", { name: "Send Invite" });
    await expect(sendInvite).toBeDisabled();

    await page.getByRole("radio", { name: new RegExp(day) }).click();
    await expect(page.getByRole("radio", { name: new RegExp(day) })).toHaveAttribute("aria-checked", "true");
    await sendInvite.click();

    await expect(page.getByRole("status")).toContainText(`Invite sent for ${label}`);
    await expect(page.getByText(`Invite sent for ${label}`, { exact: true })).toBeVisible();

    await expect
      .poll(async () => (await db.sql<{ status: string }>(`SELECT status FROM matches WHERE id = 'm1'`))[0].status)
      .toBe("intro_scheduled");
    const invites = await db.sql<{ starts_at: Date }>(`SELECT starts_at FROM intro_invites WHERE match_id = 'm1'`);
    expect(invites.map((i) => i.starts_at.toISOString())).toEqual([second]);

    await page.reload();
    await expect(page.getByText(`Intro call invite: ${label}`)).toBeVisible();
    await expect(page.getByRole("status")).toContainText(`Invite sent for ${day}`);
  });

  test("shows the step the match is on", async ({ page }) => {
    const progress = page.getByRole("list", { name: "Progress" });
    await expect(progress.locator('[aria-current="step"]')).toContainText("Interested");
  });
});

// Behavior change (Dec 3): Match Details used to say "Interested" for every match. A lab that
// hasn't said yes now shows as waiting, and chat and invites stay locked (the server checks too).
test.describe("Match Details before the lab says yes (company)", () => {
  test("shows the lab as waiting and locks chat and invites", async ({ page }) => {
    await page.goto("/matches/m2");
    await expect(page.getByRole("heading", { name: "NYU Medical Imaging Lab" })).toBeVisible();
    // Changed Dec 3: the "Waiting for the lab to respond" pill is gone; the chat banner says it.
    await expect(page.getByText("Waiting for Dr. Torres to respond")).toBeVisible();
    await expect(page.getByText("Interested in your challenge")).toHaveCount(0);
    await expect(page.getByPlaceholder(/Write a message/)).toHaveCount(0);
    await expect(page.getByRole("radio")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Schedule Intro Call" })).toBeDisabled();
    await expect(page.getByText("You can propose a time once Dr. Torres says yes.")).toBeVisible();
    await expect(page.getByRole("list", { name: "Progress" }).locator('[aria-current="step"]')).toContainText(
      "Matched",
    );
  });

  test("uses the lab lead's own title", async ({ page, db }) => {
    // Changed Dec 4: every seed lead is "Dr.", so give one a different title.
    await db.sql(`UPDATE labs SET lead = 'Prof. Michael Torres' WHERE id = 'nyu-med-imaging'`);
    await page.goto("/matches/m2");
    await expect(page.getByText("Waiting for Prof. Torres to respond")).toBeVisible();
  });
});

test("a new challenge flows from company to researcher and back", async ({ page }) => {
  // Company submits a challenge.
  await page.goto("/challenges/new");
  await page.locator("#problem").fill("Explain each alert to radiologists");
  await submitIntake(page);
  await expect(page.getByRole("status")).toContainText("Challenge submitted");

  // The researcher sees it and says yes.
  await page.getByRole("button", { name: "Researcher" }).click();
  await expect(page).toHaveURL(/\/challenges$/);
  const card = page
    .getByRole("listitem")
    .filter({ has: page.getByText("Explain each alert to radiologists") })
    .filter({ hasText: "% match" });
  await expect(card).toContainText("80% match");
  await card.getByRole("button", { name: "Express Interest" }).click();
  await expect(card.getByText("Interest sent")).toBeVisible();

  // My Challenges shows the new challenge first, with that lab's yes.
  // Behavior change (Dec 2): Matches used to open straight onto this match's details.
  await page.getByRole("button", { name: "Company" }).click();
  await expect(page).toHaveURL(/\/challenges\/new$/);
  await page.getByRole("navigation").filter({ visible: true }).getByRole("link", { name: "My Challenges" }).click();
  await expect(page).toHaveURL(/\/matches$/);
  const group = page.locator("main section").filter({ visible: true }).first();
  await expect(group.getByRole("heading")).toHaveText("Explain each alert to radiologists");
  const row = group.getByRole("link").filter({ hasText: "Applied AI Lab" });
  await expect(row).toContainText("Interested");
  await row.click();
  await expect(page).toHaveURL(/\/matches\/.+/);
  await expect(page.getByText("80% match").filter({ visible: true })).toBeVisible();
  await expect(page.locator("section").filter({ hasText: "Why this is a strong match" })).toContainText(
    "Medical Imaging",
  );

  // The company writes, and the researcher reads and replies in their Conversations.
  await page.getByPlaceholder(/Write a message/).fill("Thanks! Could you start in January?");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Thanks! Could you start in January?")).toBeVisible();
  const matchUrl = page.url();

  await page.getByRole("button", { name: "Researcher" }).click();
  await expect(page).toHaveURL(/\/challenges$/);
  await page.getByRole("navigation").filter({ visible: true }).getByRole("link", { name: "Conversations" }).click();
  await page.getByRole("link").filter({ hasText: "Explain each alert to radiologists" }).click();
  await expect(page).toHaveURL(matchUrl);
  await expect(page.getByText("Thanks! Could you start in January?").filter({ visible: true })).toBeVisible();
  await page.getByPlaceholder(/Write a message/).fill("January works for us.");
  await page.keyboard.press("Enter");
  await expect(page.getByText("January works for us.").filter({ visible: true })).toBeVisible();

  await page.getByRole("button", { name: "Company" }).click();
  await expect(page).toHaveURL(/\/challenges\/new$/);
  await page.goto(matchUrl);
  await expect(page.getByText("January works for us.")).toBeVisible();
});

// New Dec 3 (#12d): quick replies write a real, editable draft for this match.
test.describe("Quick replies", () => {
  test("fill in a draft for the company without sending it", async ({ page, db }) => {
    await page.goto("/matches/m1");
    const box = page.getByPlaceholder(/Write a message/);
    await page.getByRole("button", { name: "Explain data access" }).click();
    await expect(box).toHaveValue(/^Here's what we can share for now, Dr\. Morgan: 12-week pilot;/);
    await expect(box).toBeFocused();
    await page.getByRole("button", { name: "Propose an intro call" }).click();
    await expect(box).toHaveValue(/would you have 30 minutes for an intro call/);
    await expect(page.getByRole("radiogroup", { name: "Intro call times" })).toBeInViewport();
    // Changed Dec 3 (#10): other matches have seed messages too, so count m1's only.
    expect(await db.sql(`SELECT 1 FROM messages WHERE match_id = 'm1'`)).toHaveLength(1); // only the seed message
  });

  test("follow the intro call for the lab", async ({ page, db }) => {
    await db.sql(`INSERT INTO intro_invites (match_id, starts_at) VALUES ('m1', now() + interval '2 days')`);
    await db.sql(`UPDATE matches SET status = 'intro_scheduled' WHERE id = 'm1'`);
    await asRole(page, "researcher");
    await page.goto("/matches/m1");
    await page.getByRole("button", { name: "Share relevant work" }).click();
    await expect(page.getByPlaceholder(/Write a message/)).toHaveValue(/^Hi Dylan, here's some of our related work: /);
    await page.getByRole("button", { name: "Confirm the intro call" }).click();
    await expect(page.getByPlaceholder(/Write a message/)).toHaveValue(/^Thanks, Dylan\. .+ works for me/);
  });
});
