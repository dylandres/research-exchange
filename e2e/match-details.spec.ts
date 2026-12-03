import { asRole, expect, test } from "./fixtures";

test.describe("Match Details (company)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/matches");
  });

  test("shows the lab that expressed interest and why it matched", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "Applied AI Lab" })).toBeVisible();
    await expect(page.getByText("95% match")).toBeVisible();
    await expect(page.getByText("Interested in your challenge")).toBeVisible();
    await expect(page.getByText("Dr. Morgan expressed interest in your challenge")).toBeVisible();
    await expect(page.getByText(/I saw your challenge on reducing false positives/)).toBeVisible();

    const why = page.locator("section").filter({ hasText: "Why this is a strong match" });
    await expect(why).toContainText("Shared research areas");
    await expect(why).toContainText("Calibrated screening models");
    await expect(why).toContainText("1 PhD student and 20% PI time");
    await expect(page.getByText("Not scheduled yet")).toBeVisible();
  });

  test("saves chat messages", async ({ page, db }) => {
    await page.getByRole("button", { name: "Ask about approach" }).click();
    await expect(page.getByPlaceholder(/Write a message/)).toHaveValue("Ask about approach");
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

  test("saves an intro-call invite and posts it in the chat", async ({ page, db }) => {
    const sendInvite = page.getByRole("button", { name: "Send Invite" });
    await expect(sendInvite).toBeDisabled();

    await page.getByRole("radio", { name: /Wed, Nov 25/ }).click();
    await expect(page.getByRole("radio", { name: /Wed, Nov 25/ })).toHaveAttribute("aria-checked", "true");
    await sendInvite.click();

    await expect(page.getByRole("status")).toContainText("Invite sent for Wed, Nov 25, 10:30 AM ET");
    await expect(page.getByText("Invite sent for Wed, Nov 25, 10:30 AM ET", { exact: true })).toBeVisible();

    await expect
      .poll(async () => (await db.sql<{ status: string }>(`SELECT status FROM matches WHERE id = 'm1'`))[0].status)
      .toBe("intro_scheduled");
    const invites = await db.sql<{ starts_at: Date }>(`SELECT starts_at FROM intro_invites WHERE match_id = 'm1'`);
    expect(invites.map((i) => i.starts_at.toISOString())).toEqual(["2026-11-25T15:30:00.000Z"]);

    await page.reload();
    await expect(page.getByText(/Intro call invite: Wed, Nov 25, 10:30 AM ET/)).toBeVisible();
    await expect(page.getByRole("status")).toContainText("Invite sent for Wed, Nov 25");
  });

  test("researchers see a note instead", async ({ page }) => {
    await asRole(page, "researcher");
    await page.reload();
    await expect(page.getByText("The researcher's view of a match isn't built yet.")).toBeVisible();
  });
});

test("a new challenge flows from company to researcher and back", async ({ page }) => {
  // Company submits a challenge.
  await page.goto("/challenges/new");
  await page.locator("#problem").fill("Explain each alert to radiologists");
  await page.getByRole("button", { name: "Submit Challenge" }).click();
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

  // The company's Matches page now features that match.
  await page.getByRole("button", { name: "Company" }).click();
  await page.getByRole("link", { name: /Matches/ }).click();
  await expect(page.getByText("80% match")).toBeVisible();
  await expect(page.locator("section").filter({ hasText: "Why this is a strong match" })).toContainText(
    "Medical Imaging",
  );
});
