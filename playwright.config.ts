import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// End-to-end tests run a production build against the Neon "test" branch, which every
// test resets to the seed data (see e2e/fixtures.ts). They never touch dev or production.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const testDb = process.env.TEST_DATABASE_URL;
if (!testDb || !process.env.TEST_DATABASE_URL_UNPOOLED) {
  throw new Error("Set TEST_DATABASE_URL and TEST_DATABASE_URL_UNPOOLED (the Neon test branch).");
}
if (testDb === process.env.DATABASE_URL) {
  throw new Error("TEST_DATABASE_URL must point at the test branch, not the app's database.");
}

const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  // Tests share one database, so run them one at a time.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    viewport: { width: 1440, height: 1000 },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 } } }],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/challenges/new`,
    // Never reuse a server that might be using another database.
    reuseExistingServer: false,
    timeout: 180_000,
    // A fixed passcode for the matchmaker console tests (e2e/admin.spec.ts).
    env: { DATABASE_URL: testDb, ADMIN_PASSCODE: "test-passcode" },
  },
});
