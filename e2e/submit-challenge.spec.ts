import { asRole, expect, navBadge, submitIntake, test } from "./fixtures";

test.describe("Submit a Research Challenge", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/challenges/new");
  });

  test("starts with the example challenge filled in", async ({ page }) => {
    await expect(page.locator("#problem")).toHaveValue("How can we reduce false positives in medical imaging models?");
    await expect(page.locator("#goal")).toHaveValue("- False positives < 40%\n- Sensitivity > 95%");
    await expect(page.getByRole("button", { name: "Remove Computer Vision" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Remove Medical Imaging" })).toBeVisible();
    // Changed Dec 3: no empty "Matching Labs" card before submitting; it appears with the results.
    await expect(page.getByRole("heading", { name: "Matching Labs" })).toHaveCount(0);
  });

  // Changed Dec 3 (#5): the form has three steps, so step 1's fields gate "Next", not "Submit".
  test("requires a problem statement, a goal and a research area", async ({ page }) => {
    const submit = page.getByRole("button", { name: "Next: Resources" });
    await expect(submit).toBeEnabled();

    // Retry the first typing until the page has hydrated (typing before that is lost).
    await expect(async () => {
      await page.locator("#problem").fill("");
      await expect(submit).toBeDisabled({ timeout: 1_000 });
    }).toPass();
    await page.locator("#problem").fill("A problem");
    await expect(submit).toBeEnabled();

    await page.locator("#goal").fill("  ");
    await expect(submit).toBeDisabled();
    await page.locator("#goal").fill("A goal");

    await page.getByRole("button", { name: "Remove Computer Vision" }).click();
    await page.getByRole("button", { name: "Remove Medical Imaging" }).click();
    await expect(submit).toBeDisabled();
    await page.getByLabel("Add a research area").selectOption("Robustness");
    await expect(page.getByRole("button", { name: "Remove Robustness" })).toBeVisible();
    await expect(submit).toBeEnabled();
  });

  test("saves the challenge and notifies labs that share a research area", async ({ page, db }) => {
    await page.locator("#problem").fill("Flag unreliable sensor readings");
    await page.locator("#goal").fill("- Catch 90% of bad readings\n- Under 5% false alarms");
    await submitIntake(page);

    await expect(page.getByRole("status")).toContainText("Challenge submitted");
    await expect(page.getByRole("status")).toContainText("2 labs");
    await expect(page.getByRole("heading", { name: "Matching Labs" })).toBeVisible();
    const notified = page.getByRole("listitem").filter({ hasText: "Notified" });
    await expect(notified).toHaveCount(2);
    await expect(notified.nth(0)).toContainText("Applied AI Lab");
    await expect(notified.nth(1)).toContainText("NYU Medical Imaging Lab");
    await expect(page.getByRole("button", { name: "Challenge Submitted" })).toBeDisabled();

    const [challenge] = await db.sql<{ id: string; company_id: string; goal: string[]; research_areas: string[] }>(
      `SELECT id, company_id, goal, research_areas FROM challenges WHERE title = $1`,
      ["Flag unreliable sensor readings"],
    );
    expect(challenge.company_id).toBe("meridian");
    expect(challenge.goal).toEqual(["Catch 90% of bad readings", "Under 5% false alarms"]);
    expect(challenge.research_areas).toEqual(["Computer Vision", "Medical Imaging"]);

    const matches = await db.sql<{ lab_id: string; score: number; status: string }>(
      `SELECT lab_id, score, status FROM matches WHERE challenge_id = $1 ORDER BY lab_id`,
      [challenge.id],
    );
    expect(matches).toEqual([
      { lab_id: "ct-applied-ai", score: 80, status: "notified" },
      { lab_id: "nyu-med-imaging", score: 80, status: "notified" },
    ]);

    // Behavior change (Dec 3): badges count what needs the user. The new challenge is now
    // waiting for Dr. Morgan's answer, so the lab's New Matches count goes from 2 to 3.
    await asRole(page, "researcher");
    await page.goto("/challenges");
    await expect(navBadge(page, "New Matches")).toHaveText("3");
  });

  test("says the team will match by hand when no lab fits", async ({ page, db }) => {
    await page.locator("#problem").fill("Stronger battery materials");
    await page.getByRole("button", { name: "Remove Computer Vision" }).click();
    await page.getByRole("button", { name: "Remove Medical Imaging" }).click();
    await page.getByLabel("Add a research area").selectOption("Materials Science");
    await submitIntake(page);

    await expect(page.getByRole("status")).toContainText("find researchers for you by hand");
    await expect(page.getByText("Labs notified")).toHaveCount(0);

    const rows = await db.sql(
      `SELECT m.id FROM matches m JOIN challenges c ON c.id = m.challenge_id WHERE c.title = $1`,
      ["Stronger battery materials"],
    );
    expect(rows).toHaveLength(0);
    expect(await db.sql(`SELECT id FROM challenges WHERE title = $1`, ["Stronger battery materials"])).toHaveLength(1);
  });

  // New Dec 3 (#5): the full intake form, in three steps.
  test("walks through the three intake steps and can go back", async ({ page }) => {
    const steps = page.getByRole("list", { name: "Intake steps" });
    await expect(steps.locator('[aria-current="step"]')).toContainText("Problem");
    await expect(page.getByLabel("Why is this problem important to your company?")).toHaveValue(/triage queue/);
    await page.getByRole("button", { name: "Next: Resources" }).click();
    await expect(steps.locator('[aria-current="step"]')).toContainText("Resources");
    await expect(page.getByRole("checkbox", { name: "Anonymized or sample data" })).toBeChecked();
    await expect(
      page.getByRole("radio", { name: "I would share sensitive information only after signing an NDA." }),
    ).toBeChecked();
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.locator("#problem")).toHaveValue("How can we reduce false positives in medical imaging models?");
    await page.getByRole("button", { name: "Next: Resources" }).click();
    await page.getByRole("button", { name: "Next: Scope" }).click();
    await expect(steps.locator('[aria-current="step"]')).toContainText("Scope");
    await expect(page.locator("#engagementType")).toHaveValue("Pilot Project");
  });

  test("requires an engagement type on the last step", async ({ page }) => {
    await page.getByRole("button", { name: "Next: Resources" }).click();
    await page.getByRole("button", { name: "Next: Scope" }).click();
    await page.locator("#engagementType").selectOption("");
    await expect(page.getByRole("button", { name: "Submit Challenge" })).toBeDisabled();
    await page.locator("#engagementType").selectOption("Consulting");
    await expect(page.getByRole("button", { name: "Submit Challenge" })).toBeEnabled();
  });

  test("saves every intake answer and builds the card details from them", async ({ page, db }) => {
    await page.locator("#problem").fill("Forecast clinic no-shows");
    await page.getByLabel("Why is this problem important to your company?").fill("Empty slots cost us revenue.");
    await page.getByRole("button", { name: "Next: Resources" }).click();
    await page.getByLabel("What have you already tried?").fill("A spreadsheet model.");
    await page.getByRole("checkbox", { name: "Lack of time" }).check();
    await page.getByRole("checkbox", { name: "Existing code or software" }).check();
    await page.getByRole("checkbox", { name: "Anonymized or sample data" }).uncheck();
    await page.getByLabel("Anything you wouldn't share before a researcher is selected?").fill("Patient names.");
    await page
      .getByRole("radio", {
        name: "I would share high-level or anonymized information initially and more details after selecting a researcher.",
      })
      .check();
    await page.getByRole("button", { name: "Next: Scope" }).click();
    await page.locator("#engagementType").selectOption("Consulting");
    await page.getByRole("radio", { name: "4–8 weeks" }).check();
    await page.getByRole("radio", { name: "3–5 hours" }).check();
    await page.getByRole("button", { name: "Submit Challenge" }).click();
    await expect(page.getByRole("status")).toContainText("Challenge submitted");

    const [row] = await db.sql(
      `SELECT engagement_type, why_important, tried, blockers, shareable_resources, not_shared, confidentiality,
         duration_bucket, hours_per_week, duration, details
       FROM challenges WHERE title = 'Forecast clinic no-shows'`,
    );
    expect(row).toEqual({
      engagement_type: "Consulting",
      why_important: "Empty slots cost us revenue.",
      tried: "A spreadsheet model.",
      blockers: ["Lack of specialized expertise", "Lack of research capability", "Lack of time"],
      shareable_resources: [
        "General description of the problem",
        "Technical documentation",
        "Existing code or software",
      ],
      not_shared: "Patient names.",
      confidentiality:
        "I would share high-level or anonymized information initially and more details after selecting a researcher.",
      duration_bucket: "4–8 weeks",
      hours_per_week: "3–5 hours",
      duration: "4–8 weeks",
      details: ["4–8 weeks", "3–5 h/week", "Anonymized data first", "Existing code available"],
    });

    // The lab sees the new card details on New Matches.
    await asRole(page, "researcher");
    await page.goto("/challenges");
    const card = page
      .getByRole("listitem")
      .filter({ hasText: "Forecast clinic no-shows" })
      .filter({ hasText: "% match" });
    await expect(card).toContainText("3–5 h/week");
    await expect(card).toContainText("Consulting");
  });
});

test("the lab sees the intake answers in a conversation", async ({ page }) => {
  await asRole(page, "researcher");
  await page.goto("/matches/m1");
  const challenge = page.locator("section").filter({ has: page.getByRole("heading", { name: "The challenge" }) });
  await expect(challenge).toContainText("Why it matters");
  await expect(challenge).toContainText("Radiologists stop trusting the triage queue");
  await expect(challenge).toContainText("Lack of research capability");
  await expect(challenge).toContainText("2–3 months · 6–10 hours a week");
});
