import { asRole, expect, test, submitIntake } from "./fixtures";

test.describe("Lab Profile", () => {
  test("opens from Match Details (company)", async ({ page }) => {
    await page.goto("/matches/m1");
    await page.getByRole("link", { name: "View Lab Profile" }).click();
    await expect(page).toHaveURL(/\/labs\/ct-applied-ai$/);
    await expect(page.getByRole("heading", { name: "Lab Profile" })).toBeVisible();
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { name: "Applied AI Lab" })).toBeVisible();
    await expect(main.getByText("Dr. Alex Morgan")).toBeVisible();
    for (const heading of ["Research focus", "Relevant work", "Working together", "Engagement types"]) {
      await expect(main.getByRole("heading", { name: heading })).toBeVisible();
    }
    await expect(main.getByText("Model Interpretability")).toBeVisible();
  });

  test("reads the lab from the database", async ({ page, db }) => {
    await db.sql(`UPDATE labs SET focus = 'Edited focus for the test' WHERE id = 'nyu-med-imaging'`);
    await page.goto("/labs/nyu-med-imaging");
    await expect(page.getByRole("main").getByRole("heading", { name: "NYU Medical Imaging Lab" })).toBeVisible();
    await expect(page.getByText("Edited focus for the test")).toBeVisible();
  });

  test("is the researcher's Lab Profile in the sidebar", async ({ page }) => {
    await asRole(page, "researcher");
    await page.goto("/challenges");
    await page.getByRole("navigation").getByRole("link", { name: "Lab Profile" }).click();
    await expect(page).toHaveURL(/\/labs\/ct-applied-ai$/);
    await expect(page.getByRole("navigation").getByRole("link", { name: "Lab Profile" })).toHaveClass(/text-brand/);
  });

  test("shows not found for an unknown lab", async ({ page }) => {
    await page.goto("/labs/no-such-lab");
    await expect(page.getByText(/could not be found|not found/i).first()).toBeVisible();
  });
});

// The expertise form moved here from Browse (Dec 3), and now it's saved.
test.describe("Lab Profile editing (researcher)", () => {
  test.beforeEach(async ({ page }) => {
    await asRole(page, "researcher");
    await page.goto("/labs/ct-applied-ai");
  });

  test("saves the lab's profile", async ({ page, db }) => {
    const save = page.getByRole("button", { name: "Save Profile" });
    await expect(page.locator("#focus")).toHaveValue(/Interpretable and robust machine learning/);
    await expect(save).toBeDisabled(); // nothing changed yet

    await page.locator("#focus").fill("Trustworthy ML for clinical screening.");
    await page.locator("#capacity").fill("2 PhD students from March 2027");
    await page.getByRole("button", { name: "Consulting" }).click();
    await page.getByLabel("Add a research area").selectOption("Computer Vision");
    await save.click();
    await expect(page.getByRole("status")).toHaveText("Saved");

    const [lab] = await db.sql<{ focus: string; capacity: string; areas: string[]; engagement_types: string[] }>(
      `SELECT focus, capacity, areas, engagement_types FROM labs WHERE id = 'ct-applied-ai'`,
    );
    expect(lab.focus).toBe("Trustworthy ML for clinical screening.");
    expect(lab.capacity).toBe("2 PhD students from March 2027");
    expect(lab.areas).toContain("Computer Vision");
    expect(lab.engagement_types).toEqual(["Sponsored Research", "Pilot Project", "Consulting"]);

    await page.reload();
    await expect(page.locator("#focus")).toHaveValue("Trustworthy ML for clinical screening.");
  });

  test("requires a focus and at least one area", async ({ page }) => {
    const save = page.getByRole("button", { name: "Save Profile" });
    // Typing before the page hydrates is lost (flaky about 1 in 30 runs), so retry the typing until
    // the form reacts. The assertion itself is unchanged.
    await expect(async () => {
      await page.locator("#focus").fill(" ");
      await expect(save).toBeDisabled({ timeout: 1_000 });
    }).toPass();
    await page.locator("#focus").fill("Something");
    for (const area of ["Machine Learning", "Medical Imaging", "Model Interpretability", "Robustness"]) {
      await page.getByRole("button", { name: `Remove ${area}` }).click();
    }
    await expect(save).toBeDisabled();
  });

  test("its research areas decide which new challenges it's matched to", async ({ page }) => {
    await page.getByRole("button", { name: "Remove Medical Imaging" }).click();
    await page.getByRole("button", { name: "Save Profile" }).click();
    await expect(page.getByRole("status")).toHaveText("Saved");

    // The company's default challenge areas are Computer Vision and Medical Imaging.
    await asRole(page, "company");
    await page.goto("/challenges/new");
    await page.locator("#problem").fill("Detect drift in scanner calibration");
    await submitIntake(page);
    await expect(page.getByRole("status")).toContainText("1 lab");
    await expect(page.getByRole("listitem").filter({ hasText: "Notified" })).toHaveText([/NYU Medical Imaging Lab/]);
  });

  test("other labs' profiles are read-only", async ({ page }) => {
    await page.goto("/labs/nyu-med-imaging");
    await expect(page.getByRole("main").getByRole("heading", { name: "NYU Medical Imaging Lab" })).toBeVisible();
    await expect(page.locator("#focus")).toHaveCount(0);
  });

  test("companies see it read-only", async ({ page }) => {
    await asRole(page, "company");
    await page.reload();
    await expect(page.getByRole("main").getByRole("heading", { name: "Research focus" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Save Profile" })).toHaveCount(0);
  });
});
