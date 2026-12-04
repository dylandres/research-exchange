@AGENTS.md

# Research Exchange

Product Studio (TECH 5900, Cornell Tech), Team 104, fall 2026.

HMW: "How might we improve how knowledge flows out of universities?"

Research Exchange is a two-sided platform. Companies (starting with early-stage NYC startups) submit research challenges and get matched with university researchers and labs. The name is "Research Exchange", not "The Research Exchange".

Source material (decks, docs, experiment sheets) is in the team Google Drive under "Team 104 - ...".

## Current scope

A working demo, backed by Neon Postgres. There is no real auth: a "Demo view" switcher in the header toggles between the company and researcher side, and the avatar menu signs in as either of the 2 seed companies (Meridian Health, Clause AI) or 3 seed labs (Dr. Alex Morgan, Dr. Hannah Okafor, Dr. Michael Torres; default: Meridian Health and Dr. Morgan's Applied AI Lab). Two seed matches start further along so a live demo can show every step (`seedPipeline` in `lib/demo-data.ts`): m8 (Meridian Health and Dr. Okafor) just had its intro call, and m10 (Clause AI and Dr. Okafor) is a running project. Submitted challenges, expressions of interest, chat messages and intro-call invites are saved to the database.

Screens (no longer tied to the mockups; each page does one job):

- **Company:** New Challenge (`/challenges/new`, the team's intake form in three steps: Problem → Resources → Scope), My Challenges (`/matches`, each challenge with its labs and their status), Match Details (`/matches/[id]`), Company Profile (`/companies/[id]`, editable by that company, read-only for labs).
- **Researcher:** New Matches (`/challenges`, challenges the lab hasn't answered), Conversations (`/matches`), Conversation (`/matches/[id]`), Lab Profile (`/labs/[id]`, editable and saved).
- **Both:** Projects (`/projects`).
- **Team (not in the sidebar):** the matchmaker console (`/admin`) and experiment metrics (`/admin/metrics`), behind one shared passcode, `ADMIN_PASSCODE` (off when unset). The console has a "Review new challenges" switch, off by default: when on, new matches are saved as `suggested` (labs can't see them) until the team picks labs and sends.
- **Both sides** follow the same steps, from `lib/pipeline.ts`: Matched → Interested → Intro Call → Scoping → Project. The match's status decides the step (`suggested`, `notified`, `interested`, `intro_scheduled`, `scoping`, `project`, `completed`, `closed`). Chat and invites stay locked until the lab says yes, and the server actions enforce that.
  - **Intro call:** the company proposes a time (three suggestions, or any weekday 9:00 to 4:30 New York time up to two weeks out); the lab accepts or asks for another time. `callTurn` says whose move it is.
  - **After the call** (start + 30 minutes): each side chooses Continue to scoping or Not a fit (with a reason). Both continuing → `scoping`; either not a fit → `closed`, and the chat goes read-only.
  - **Scoping:** both sides sign a mutual NDA (`lib/nda.ts`, a recorded "I agree" with name and date, not a legal e-signature); after both sign, the company can add data details only this lab sees.
  - **Scope** (`lib/scope.ts`): after the NDA, the lab drafts a written plan (approach, milestones, timeline, team, engagement, data, publication/IP) and sends numbered versions; the company comments per section or accepts; the lab confirms after the company accepts, and the match becomes `project`.
  - **Project** (`lib/project.ts`): the accepted milestones become a checklist (copied into `milestones`). The lab marks one delivered; the company confirms or asks for changes. "Week N" due dates count from `project_started_at` and show Overdue. The last confirmation makes the match `completed`, and each side leaves one review. `/projects` lists both sides' projects.
  - **Ending a match:** either side can end an open match (`interested` through `project`) with a reason ("End this match" under the call card). `closed_by`, `closed_reason` and `closed_from` record it, and the progress strip stays on the step it closed from.
  - Every page polls with `router.refresh()` every 3 seconds while visible (`components/auto-refresh.tsx`, mounted in the sidebar; no websockets). Message, invite and call-outcome actions take the identity the page was shown as and refuse if the cookie changed, because tabs in one browser share the role.
- **Sidebar** lists only built screens. Badges count what needs the user: for the company, labs that said yes with no call yet, asked for another time, or a call waiting for its answer; for the researcher, unanswered challenges (New Matches) and invites or calls waiting for an answer (Conversations). Below `md` the sidebar becomes a top bar; every page must fit 390px without scrolling sideways.
- **Demo mode** (avatar menu → Start demo mode, `rx-demo` cookie): new rows are tagged `source = 'demo'` and the first change to an existing match, invite, milestone, lab or company is saved in `demo_undo`; "Reset demo" in the banner deletes the demo rows and restores the rest (`lib/demo-mode.ts`). Use it when presenting on the production URL.
- **Not built:** accounts, follow-on projects, pricing, notifications.

## Code map

- `db/schema.sql`: the tables. `scripts/db-setup.ts` applies it and loads the seed rows (`npm run db:setup` keeps existing rows; `npm run db:reset` deletes ALL rows first).
- `lib/demo-data.ts`: types, form options (research areas, engagement types), the demo users, and the seed rows. A unit test checks that every seed match's shared areas are really shared. Pages don't read the seed arrays; they read the database.
- `lib/db.ts` (connection pool) and `lib/data.ts` (all reads). Every read calls `connection()`, so it runs per request and must sit inside `<Suspense>`.
- `app/actions.ts`: server actions for every write (`submitChallenge`, `expressInterest`, `sendMessage`, `sendIntroInvite`, `respondToInvite`, `recordCallOutcome`, `signNda`, `saveDataDetails`, `saveScopeDraft`, `sendScope`, `commentOnScope`, `acceptScope`, `markMilestoneDelivered`, `reviewMilestone`, `leaveReview`, `endMatch`, `updateLabProfile`, `updateCompanyProfile`, demo mode, and the console's `adminSignIn`, `setReview`, `sendToLabs`, plus `logEvent` for metrics). Each checks the role from the cookie and that the match belongs to that side; never trust a role or sender sent from the browser. They call `refresh()` so the page re-reads. Clients use `useOptimistic` to show changes immediately.
- `lib/pipeline.ts`: the shared steps, which step a status is on, status labels per side, whose move the intro call is, and the after-call rules. `lib/slots.ts`: intro-call times and which times can be booked (`isBookable`). `lib/quick-replies.ts`: the chat's quick-reply drafts. `lib/metrics.ts`: the experiment funnel and thresholds. `lib/admin.ts`: the console passcode and review switch.
- `lib/matching.ts`: pure rules for submitting a challenge (text cleanup, which labs match, scores, and the card chips built from the intake answers). Matching is a research-area overlap: score 70 + 10 per shared area, max 95. The team still matches by hand, now through the console.
- `source` on challenges, matches, messages, invites, call outcomes and events is `live`, `demo` or `seed` (the seed rows). Metrics count `live` only.
- `lib/role.ts`: who you are lives in cookies: `rx-role` (side), `rx-company` and `rx-lab` (which account on each side, default Meridian and Dr. Morgan's lab). Only the `setRole` and `setAccount` server actions set them. Reads and actions use `getCompanyId()` / `getLabId()`; there are no hard-coded demo ids. `getIdentity()` (e.g. `company:meridian`) is how tabs notice a switch made in another tab.
- `next.config.ts`: redirects `/` to the role's home screen based on the cookie.
- `components/`: `sidebar`, `sidebar-nav`, `page-header` (pass `byRole` when the heading depends on the role), `role-switcher`, `account-menu`, `auto-refresh`, `demo-banner`, `admin-console`.
- Screens are a server page that loads data plus a client component for the interactive part (`submit-challenge`, `browse-challenges` (New Matches), `match-details` (used by both sides), `lab-profile-form`, `company-profile-form`). Shared pieces: `form` (fields, counter, area picker), `collaboration-steps`, `assurance-card`.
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
- Schema changes: edit `db/schema.sql` (keep it re-runnable), run `npm run db:setup` against `dev`, run the tests (they reset `test` with the new schema), then run it against `production` before deploying code that needs it. `db:setup` only fills seed profiles and intake answers that are still empty, so edits made in the app are kept.
- `ADMIN_PASSCODE` turns on `/admin`. Set it in Vercel to use the console there; the e2e tests set their own.
- `.mcp.json` configures the Neon MCP server, and each person signs in with their own Neon account. Ask before running destructive Neon operations such as deleting a branch, database or project.
- Hosting: Vercel project `research-exchange-plat`, live at https://research-exchange-plat.vercel.app. Every push to `main` deploys to production, and other branches get preview URLs. `DATABASE_URL` is set in Vercel for Production (`production` branch) and Preview (`dev` branch). `vercel.json` pins functions to `cle1` (Cleveland), next to Neon.
