@AGENTS.md

# Research Exchange

Product Studio (TECH 5900, Cornell Tech), Team 104, fall 2026.

HMW: "How might we improve how knowledge flows out of universities?"

Research Exchange is a two-sided platform. Companies (starting with early-stage NYC startups) submit research challenges and get matched with university researchers and labs. The name is "Research Exchange", not "The Research Exchange".

Source material (decks, docs, experiment sheets) is in the team Google Drive under "Team 104 - ...".

## Current scope

A working demo, backed by Neon Postgres. There is no real auth: a "Demo view" switcher in the header toggles between the company and researcher side, and the avatar menu signs in as any of the 3 seed companies or 3 seed labs (default: Meridian Health and Dr. Alex Morgan's Applied AI Lab). Submitted challenges, expressions of interest, chat messages and intro-call invites are saved to the database.

Screens (no longer tied to the mockups; each page does one job):

- **Company:** New Challenge (`/challenges/new`, submit), My Challenges (`/matches`, each challenge with its labs and their status), Match Details (`/matches/[id]`).
- **Researcher:** New Matches (`/challenges`, challenges the lab hasn't answered), Conversations (`/matches`), Conversation (`/matches/[id]`), Lab Profile (`/labs/[id]`, editable and saved).
- **Both sides** follow the same steps, from `lib/pipeline.ts`: Matched → Interested → Intro Call → Scoping → Project. The match's status decides the step. Chat and invites stay locked until the lab says yes, and the server actions enforce that. Every page polls with `router.refresh()` every 3 seconds while visible (`components/auto-refresh.tsx`, mounted in the sidebar; no websockets). Message and invite actions take the role the page was shown as and refuse if the cookie changed, because tabs in one browser share the role.
- **Sidebar** lists only built screens. Badges count what needs the user: for the company, labs that said yes and are waiting; for the researcher, unanswered challenges.
- **Not built:** accepting an invite in the app (needs a schema change), accounts, NDA, notifications.

## Code map

- `db/schema.sql`: the tables. `scripts/db-setup.ts` applies it and loads the seed rows (`npm run db:setup` keeps existing rows; `npm run db:reset` deletes ALL rows first).
- `lib/demo-data.ts`: types, form options (research areas, engagement types), the demo users, and the seed rows. A unit test checks that every seed match's shared areas are really shared. Pages don't read the seed arrays; they read the database.
- `lib/db.ts` (connection pool) and `lib/data.ts` (all reads). Every read calls `connection()`, so it runs per request and must sit inside `<Suspense>`.
- `app/actions.ts`: server actions for every write (`submitChallenge`, `expressInterest`, `sendMessage`, `sendIntroInvite`, `updateLabProfile`). Each checks the role from the cookie and that the match belongs to that side; never trust a role or sender sent from the browser. They call `refresh()` so the page re-reads. Clients use `useOptimistic` to show changes immediately.
- `lib/pipeline.ts`: the shared steps, which step a status is on, and status labels per side. `lib/slots.ts`: intro-call times.
- `lib/matching.ts`: pure rules for submitting a challenge (text cleanup, which labs match, scores). Matching is a research-area overlap: score 70 + 10 per shared area, max 95. The team still matches by hand.
- `lib/role.ts`: who you are lives in cookies: `rx-role` (side), `rx-company` and `rx-lab` (which account on each side, default Meridian and Dr. Morgan's lab). Only the `setRole` and `setAccount` server actions set them. Reads and actions use `getCompanyId()` / `getLabId()`; there are no hard-coded demo ids. `getIdentity()` (e.g. `company:meridian`) is how tabs notice a switch made in another tab.
- `next.config.ts`: redirects `/` to the role's home screen based on the cookie.
- `components/`: `sidebar`, `sidebar-nav`, `page-header` (pass `byRole` when the heading depends on the role), `role-switcher`, `account-menu`, `auto-refresh`.
- Screens are a server page that loads data plus a client component for the interactive part (`submit-challenge`, `browse-challenges` (New Matches), `match-details` (used by both sides), `lab-profile-form`). Shared pieces: `form` (fields, counter, area picker), `collaboration-steps`, `assurance-card`.
- Styling: Tailwind v4, icons from `lucide-react`. `brand` / `brand-50` in `app/globals.css` are the **side's accent**: red for companies, indigo for researchers, switched by the sidebar's `data-side` label. Use `brand` for the main action and highlights; tags are grey unless they're shared areas. The logo uses `text-logo` (always red), and errors and required marks use `red-700` so they stay red on the researcher side.

## Gotchas

- `cacheComponents` is on, so anything that reads cookies or other request data must be inside `<Suspense>`. Otherwise `npm run build` fails during prerendering.
- Before finishing a change, run `npm run lint`, `npx tsc --noEmit`, `npm test` and `npm run test:e2e`. All must pass.

## Tests

Every change keeps the suite green and adds to it. This is a team rule, not optional:

- **New feature or change:** add tests for it in the same change. Pure logic goes in `lib/` with a unit test next to it; anything a user can see or do gets an end-to-end test.
- **Changed behavior:** if a change alters what an existing feature does, update the affected tests on purpose and add a test for the new behavior. Never delete or loosen a test just to make it pass; say in the PR or commit which behavior changed and why.
- **Existing tests must pass** before committing or pushing.

Two suites:

- `npm test`: Vitest unit tests, `lib/**/*.test.ts`. Fast, no database. Async server components can't be unit-tested, so test the logic they use instead.
- `npm run test:e2e`: Playwright tests in `e2e/`. Builds the app and runs it on port 3100 against the Neon `test` branch (`TEST_DATABASE_URL` / `TEST_DATABASE_URL_UNPOOLED` in `.env.local`). Each test starts from freshly reset seed data, so tests can depend on seed values. Use the `test`, `expect`, `asRole` and `db.sql` helpers from `e2e/fixtures.ts`, and check saved rows with `db.sql` when a feature writes to the database. First run: `npx playwright install chromium`.

## Conventions

- Build only what was asked. Suggest extras instead of adding them.
- The README only covers running the app locally.
- Demo data uses fictional people. Don't attribute invented papers or messages to real researchers.
- Never commit `.env.local` or print the database URL.

## Infrastructure

- Database: Neon Postgres, project `research-exchange` (us-east-2), with three branches:
  - `production`: used by the live site (Vercel Production). Holds real tester activity, so never reset it.
  - `dev`: used by localhost and Vercel preview deploys. Safe to fill with test data and `npm run db:reset`.
  - `test`: used only by `npm run test:e2e`, which resets it before every test. Don't keep anything there.
- Local setup: ask Dylan for access to the Neon project, then put the `dev` branch's pooled connection string in `.env.local` as `DATABASE_URL` and the direct one as `DATABASE_URL_UNPOOLED`, and the `test` branch's as `TEST_DATABASE_URL` and `TEST_DATABASE_URL_UNPOOLED`. `npm run db:*` needs Node 22.18 or later.
- Schema changes: edit `db/schema.sql` (keep it re-runnable), run `npm run db:setup` against `dev`, run the tests (they reset `test` with the new schema), then run it against `production` before deploying code that needs it.
- `.mcp.json` configures the Neon MCP server, and each person signs in with their own Neon account. Ask before running destructive Neon operations such as deleting a branch, database or project.
- Hosting: Vercel project `research-exchange-plat`, live at https://research-exchange-plat.vercel.app. Every push to `main` deploys to production, and other branches get preview URLs. `DATABASE_URL` is set in Vercel for Production (`production` branch) and Preview (`dev` branch). `vercel.json` pins functions to `cle1` (Cleveland), next to Neon.
