import type { Page } from "@playwright/test";
import { asRole, expect, navBadge, submitIntake, test } from "./fixtures";

// New Dec 3 (build plan #7): the matchmaker console. Review is off by default, so submitting
// still goes straight to labs (covered by submit-challenge.spec.ts).

async function signIn(page: Page) {
  await page.goto("/admin");
  await page.getByLabel("Passcode").fill("test-passcode");
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page.getByRole("switch", { name: "Review new challenges" })).toBeVisible();
}

const newMatchCard = (page: Page, title: string) =>
  page.getByRole("listitem").filter({ hasText: title }).filter({ hasText: "% match" });

test("the console needs the passcode", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByRole("switch")).toHaveCount(0);
  await page.getByLabel("Passcode").fill("wrong");
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page.getByText("That passcode isn't right.")).toBeVisible();
  await expect(page.getByRole("switch")).toHaveCount(0);

  await page.getByLabel("Passcode").fill("test-passcode");
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page.getByRole("switch", { name: "Review new challenges" })).toHaveAttribute("aria-checked", "false");

  await page.getByRole("button", { name: "Sign Out" }).click();
  await expect(page.getByLabel("Passcode")).toBeVisible();
});

test("turning review on is saved", async ({ page, db }) => {
  await signIn(page);
  await page.getByRole("switch", { name: "Review new challenges" }).click();
  await expect(page.getByRole("switch", { name: "Review new challenges" })).toHaveAttribute("aria-checked", "true");
  expect(await db.sql(`SELECT value FROM settings WHERE key = 'review'`)).toEqual([{ value: "on" }]);
});

test("with review on, only the labs the team sends it to see the challenge", async ({ page, db }) => {
  await db.sql(`INSERT INTO settings (key, value) VALUES ('review', 'on')`);

  // The company submits; nothing goes to labs yet.
  await page.goto("/challenges/new");
  await page.locator("#problem").fill("Explain triage scores to radiologists");
  await submitIntake(page);
  await expect(page.getByRole("status")).toContainText("Our team is reviewing your challenge");
  await expect(page.getByText("2 suggested")).toBeVisible();

  await asRole(page, "researcher");
  await page.goto("/challenges");
  await expect(newMatchCard(page, "Explain triage scores")).toHaveCount(0);
  await expect(navBadge(page, "New Matches")).toHaveText("1"); // Changed Dec 4: smaller seed

  // The team keeps Dr. Morgan's lab, edits the note, and drops the other suggestion.
  await signIn(page);
  const card = page.getByRole("region", { name: "Explain triage scores to radiologists" });
  await expect(card).toContainText("Meridian Health");
  await card.getByRole("checkbox", { name: /NYU Medical Imaging Lab/ }).uncheck();
  await card.getByLabel("Why matched (Applied AI Lab)").fill("Dr. Morgan's interpretability work fits this well.");
  await card.getByRole("button", { name: "Send to 1 lab" }).click();
  await expect(page.getByText("Nothing to review.")).toBeVisible();

  const rows = await db.sql<{ lab_id: string; status: string; why_matched: string }>(
    `SELECT m.lab_id, m.status, m.why_matched FROM matches m JOIN challenges c ON c.id = m.challenge_id
     WHERE c.title = 'Explain triage scores to radiologists'`,
  );
  expect(rows).toEqual([
    { lab_id: "ct-applied-ai", status: "notified", why_matched: "Dr. Morgan's interpretability work fits this well." },
  ]);

  await page.goto("/challenges");
  await expect(newMatchCard(page, "Explain triage scores")).toContainText(
    "Dr. Morgan's interpretability work fits this well.",
  );
  await expect(navBadge(page, "New Matches")).toHaveText("2");

  await asRole(page, "researcher", "nyu-med-imaging");
  await page.goto("/challenges");
  await expect(page.getByRole("heading", { name: "New Matches" })).toBeVisible();
  await expect(newMatchCard(page, "Explain triage scores")).toHaveCount(0);
});

test("a challenge no lab fits can be matched by hand", async ({ page, db }) => {
  await db.sql(`INSERT INTO settings (key, value) VALUES ('review', 'on')`);
  await page.goto("/challenges/new");
  await page.locator("#problem").fill("Stronger battery materials");
  await page.getByRole("button", { name: "Remove Computer Vision" }).click();
  await page.getByRole("button", { name: "Remove Medical Imaging" }).click();
  await page.getByLabel("Add a research area").selectOption("Cybersecurity");
  await submitIntake(page);
  await expect(page.getByRole("status")).toContainText("Our team is reviewing");

  await signIn(page);
  const card = page.getByRole("region", { name: "Stronger battery materials" });
  await expect(card).toContainText("Find researchers by hand");
  await expect(card.getByRole("button", { name: /Send to/ })).toBeDisabled();
  await card.getByRole("checkbox", { name: /Language Technologies Lab/ }).check();
  await expect(card.getByRole("button", { name: "Send to 1 lab" })).toBeDisabled(); // needs a note
  await card.getByLabel(/Why matched/).fill("Robust models for secure materials data.");
  await card.getByRole("button", { name: "Send to 1 lab" }).click();
  await expect(page.getByText("Nothing to review.")).toBeVisible();

  const rows = await db.sql<{ lab_id: string; status: string }>(
    `SELECT m.lab_id, m.status FROM matches m JOIN challenges c ON c.id = m.challenge_id
     WHERE c.title = 'Stronger battery materials'`,
  );
  expect(rows).toEqual([{ lab_id: "ct-language", status: "notified" }]);
});

test("a lab can't open or answer a match still in review", async ({ page, db }) => {
  const [m] = await db.sql<{ id: string }>(`UPDATE matches SET status = 'suggested' WHERE id = 'm2' RETURNING id`);
  await asRole(page, "researcher");
  await page.goto(`/matches/${m.id}`);
  await expect(page.getByText(/could not be found|not found/i).first()).toBeVisible();
});
