# Live Sales Leaderboard — Antigravity implementation plan

Dec 20, 2026 · @Ammar Adel

## What is being built

A view-only leaderboard that runs full-screen on an office TV and ranks Ammar Academy’s sales agents by **number of sales** in the current sales month, highest first, re-ordering itself with animation whenever a manager confirms an agent’s new sale in the CRM. Nobody types data into it; every number comes from the CRM. The screen shows each agent’s name and sales count only, never money.

The plan has six phases (0 to 5). Each phase ends with a stop: Antigravity reports what it did and waits for approval before the next phase starts.

## Architecture

The board is built without Laravel: two parts, with data moving in one direction.

1. **CRM (existing, Next.js + Supabase, crm.ammar-academy.com)** exposes one new read-only JSON endpoint that returns each sales agent’s sales count for the current sales month. This is the only change to the CRM.
2. **React TV page (new, separate static site)** polls that endpoint every few seconds, sorts the agents, works out who moved up or down since the previous poll, and animates the change.

### Why no Laravel

The board needs one number per agent, and the CRM can already count it. A Laravel service in between would only copy that number from one place to another, while adding a second server to host, pay for, secure and keep running, in a language (PHP) that nothing else at the academy uses. Fewer parts also means fewer things that can leave the TV blank. If a middleware is ever needed later (history, several screens, heavy load), it can be added behind the same data contract without changing the screen.

### Data contract (frozen in Phase 0)

The CRM endpoint returns this shape. Field names can change in Phase 0; after that they are fixed for every later phase.

```json
{
  "period": { "start": "2026-11-26", "end": "2026-12-25" },
  "generated_at": "2026-12-20T17:49:00Z",
  "agents": [
    {
      "id": "uuid",
      "name": "Agent name",
      "photo_url": null,
      "sales_count": 0,
      "last_sale_at": null
    }
  ]
}
```

The endpoint carries no money amounts, customer data or lead data. The React page derives `rank`, `previous_rank` and `rank_change` (up, down, same, new) itself by comparing each poll with the one before.

## Brand and screen rules

The three colours below were read directly from the logo file `logo Ammar academy 2-01 (2).png`. No other hue is allowed anywhere on the screen.

| Token | Hex | Used for |
| --- | --- | --- |
| `--aa-white` | `#FFFFFF` | Page background, cards |
| `--aa-navy` | `#0E0F3B` | Header bar, all text, rank badges, “moved down” arrows |
| `--aa-orange` | `#F7931E` | #1 highlight, progress-bar fill, “moved up” arrows, podium accents |

- **Tints:** navy at reduced opacity (for example 8% for card borders, 60% for secondary text) is allowed. Tints of orange are allowed for bar tracks only. No grey, red or green.
- **Text is never orange on white.** That pairing is too low in contrast to read across a room. Orange is a fill; text on white is navy, and text on an orange fill is navy.
- **Rank down is not red.** Up is a solid orange arrow; down is a navy outline arrow; no change shows a navy dash.
- **Logo:** the supplied PNG, unmodified, top-left of the header on white, with clear space around it equal to the cap height of “ACADEMY”. It is never recoloured, stretched or placed on navy.
- **Canvas:** designed at 1920×1080, 16:9, landscape, scaled with viewport units so it also fills a 4K TV. No scrollbars, no cursor, no hover-only information.
- **Legibility:** agent names at least 40 px and sales counts at least 48 px at 1080p; the #1 name at least 72 px.
- **Layout:** header (logo, “Sales Leaderboard”, period dates, last-updated time); a top-3 podium with #1 in the centre and largest; a ranked list for rank 4 onward with rank badge, name, a bar showing the count relative to the leader’s count, the sales count, and movement arrow.
- **Overflow:** if the list cannot fit on one screen, it pages automatically every 10 seconds. The podium stays fixed.
- **Names:** agent names can be Arabic or English. The font must cover both scripts, and Arabic names render right-to-left inside their row.

## Ground rules for Antigravity

Paste these at the top of every phase prompt.

1. Read `AGENTS.md` in the workspace root first and follow every rule in it. If this plan conflicts with `AGENTS.md`, `AGENTS.md` wins.
2. Do only the tasks of the current phase. Do not start the next phase, and do not add features that are not listed.
3. The leaderboard lives in its own new folder/repository. Never edit the website repositories (AA-backend, AA-frontend, FrontEnd-Educational-System).
4. The CRM is live and in daily use. The only CRM change in this whole plan is the one additive, read-only endpoint in Phase 1. No existing CRM table, column, row, function or screen is changed or deleted.
5. The leaderboard never writes to the CRM or its database: no POST, PUT, PATCH or DELETE toward the CRM, ever.
6. No secrets in code or in git. Tokens and URLs go in environment variables, with a `.env.example` listing the names only.
7. Do not deploy, publish or merge anything. Stop at the end of the phase and report: what changed, which files, how to run it locally, and how each acceptance criterion was checked.

## Decisions

| Topic | Decision |
| --- | --- |
| Ranking figure | Number of sales per agent, highest first |
| What the screen shows | Agent name and sales count only; no money amounts, no percentages |
| When a sale counts | Only after the agent has uploaded the payment screenshot and a manager has confirmed the payment. Renewals never count as a sale |
| Who appears | Every sales agent; the team leader and non-sales roles do not appear |
| Middleware | None; the React page reads the CRM endpoint directly |

## Phase 0: Counting rule and data contract

**Objective:** Pin down exactly which CRM records make one “sale” and freeze the JSON contract, with no code written.

**Tasks for Antigravity**

1. Read this plan and `AGENTS.md`. Write no code in this phase.
2. Read the CRM code and database schema (read-only) and identify the record that is created when a sales agent marks a lead as booked. Report the table, the column that holds the recording agent, the timestamp column, where the payment screenshot is stored, and how a manager’s payment confirmation is stored (column and timestamp).
3. Produce `docs/leaderboard-spec.md` containing: the counting rule in one paragraph, the exact query logic in words, the final JSON contract, the tie-break rule, the refresh intervals, and the answer to every question below.
4. Produce `fixtures/board-sample.json`: a realistic sample with 8 agents that matches the contract, including one tie and one agent with zero sales.
5. Produce `fixtures/board-sample-next.json`: the same agents after two new sales, so that rank 3 overtakes rank 2. Later phases use this pair to test the animation.

**Dependencies and CRM questions**

Each question has a proposed default. The default applies unless it is changed at approval.

- **Unit of a sale:** one booking recorded by the agent, with its payment screenshot uploaded and the payment confirmed by a manager, is one sale. Two bookings from two customers are two sales; a second booking by the same customer for a different course is another sale. A later installment on an existing booking is not a new sale; the booking counts once, when its first payment is confirmed. *Default: count bookings, not payments.*
- **Period:** *Default: the academy sales month, 26th to 25th, resetting to zero on the 26th. A sale belongs to the period in which the manager confirmed it.*
- **Renewals:** a renewal is never counted as a sale for the agent. The CRM marks renewals explicitly; use that mark, do not guess. *Decided: renewals are excluded.*
- **Cancelled or fully refunded bookings:** *Default: removed from the count, so the agent’s number drops.*
- **Tie-break:** *Default: the agent who reached the count first ranks higher.*
- **Agents with zero sales:** *Default: shown at the bottom, so the whole team is always visible.*
- **Deactivated agents:** *Default: hidden.*
- **Agent photos:** do sales accounts have a photo in the CRM? *Default: initials in a navy circle.*

**Definition of done**

- [ ] The spec names the exact CRM table and columns behind a sale.
- [ ] Every question above has a written answer in `docs/leaderboard-spec.md`.
- [ ] Both fixture files validate against the contract.
- [ ] No source code, no dependencies and no CRM change exist yet.

## Phase 1: Read-only CRM endpoint

**Objective:** Give the leaderboard one safe, read-only way to get each agent’s sales count from the live CRM.

This phase is the only one that touches the CRM repository (`AmmarAcademyOfficial/ammar-academy`, `apps/crm`). It is published only after explicit approval.

**Tasks for Antigravity**

1. In the CRM app, add one new route: `GET /api/leaderboard`. Add nothing else.
2. The route returns the Phase 0 contract: every active sales agent (role = sales; team leader excluded) with the count of their bookings whose payment a manager confirmed in the current sales month, following the Phase 0 counting rule exactly.
3. Count a booking only when it has a payment screenshot and a manager has confirmed that payment. A booking that is recorded but not yet confirmed is not counted. Exclude every booking marked as a renewal.
4. Include agents with zero sales. Set `last_sale_at` to the confirmation time of the agent’s most recent counted booking, or null.
5. Protect the route with a secret key sent in an `Authorization: Bearer` header, read from a new environment variable. Requests without it get 401.
6. Allow browser requests (CORS) from the leaderboard’s own address only, also read from an environment variable.
7. The route is GET only and performs only SELECT queries. It creates no tables, columns, triggers or policies.
8. Return names and counts only: no money amounts, customer names, phone numbers or lead data.
9. Cache the response in memory for 10 seconds so that frequent polling adds no meaningful database load.
10. Add an automated test: seed three agents with known bookings (including one unconfirmed payment, one installment on an existing booking, one renewal and one booking outside the period) and assert the counts.
11. Stop. Report the diff and wait for approval before anything is merged or deployed.

**Dependencies and CRM questions**

- Phase 0 is approved.
- How is the team leader distinguished from other sales accounts in the CRM (a role, a flag)?
- Is the CRM database near its compute or disk I/O limits? If so, raise the cache time to 30 seconds.
- Who adds the two new environment variables to the CRM on DigitalOcean?

**Definition of done**

- [ ] A request with the key returns JSON that matches the contract exactly.
- [ ] A request without the key returns 401.
- [ ] For every agent, the count equals a manual count of that agent’s manager-confirmed, non-renewal bookings in the CRM for the same period.
- [ ] A booking raises the agent’s count only after a manager confirms its payment; a recorded but unconfirmed booking does not. A renewal does not raise it.
- [ ] The change is one new route file plus its test; no existing CRM behaviour changes and no migration is included.
- [ ] Nothing is deployed until approval is given.

## Phase 2: TV screen design with sample data

**Objective:** The complete on-screen design in React, on brand and readable from across the room, driven only by the fixture file.

**Tasks for Antigravity**

1. Create a new React project in its own folder, `leaderboard-screen`, with plain CSS (CSS variables for the three brand tokens). No UI kit and no chart library.
2. Add the supplied logo file to the project assets unmodified and place it in the header as described in the brand rules.
3. Build the components: Header, Podium (top 3), RankList, RankRow, CountBar, MovementArrow, StaleBanner, EmptyState.
4. Load `fixtures/board-sample.json` as the data source. No network calls in this phase.
5. Sort agents by `sales_count` descending, then by the tie-break rule. Each row shows rank, name and sales count, with the label “sales” beside the number.
6. Apply every rule in “Brand and screen rules”: the three colours only, minimum sizes, 1920×1080 base scaled by viewport units, no scrollbars, no cursor.
7. Handle the content cases: 3 or fewer agents, exactly 8, 20 agents (auto-paging list), a very long name (truncate with an ellipsis, never wrap), an Arabic name, an agent with zero sales, every agent at zero (start of the month), and a tie.
8. Show no money amount or percentage anywhere.
9. Stop and report with screenshots at 1920×1080 and 3840×2160.

**Dependencies and CRM questions**

- Phase 0 is approved. Independent of Phase 1, so it can run while Phase 1 waits for approval.
- The size and viewing distance of the office TV, to confirm the minimum font sizes.
- Whether agent photos exist (Phase 0 answer).

**Definition of done**

- [ ] A colour audit of the built CSS finds only `#FFFFFF`, `#0E0F3B`, `#F7931E` and opacity tints of them.
- [ ] No orange text sits on a white background anywhere.
- [ ] Every content case in task 7 renders without overlap, wrapping or scrollbars at both resolutions.
- [ ] The #1 agent is identifiable from the far side of the office within two seconds.
- [ ] The logo is the original file, unaltered.

## Phase 3: Live data and rank animation

**Objective:** Connect the screen to the CRM endpoint and make rank changes visibly animate, with the screen surviving network and server failures unattended.

**Tasks for Antigravity**

1. Replace the fixture import with polling of the CRM endpoint every 15 seconds. The endpoint URL and interval come from build configuration; the key is read from the page’s private URL and sent in the `Authorization` header.
2. Add a development switch that alternates between the two Phase 0 fixture files on each poll, so the animation can be tested without the CRM.
3. After each poll, sort by `sales_count` and the tie-break rule, then compare with the previous poll to set each agent’s `rank`, `previous_rank` and `rank_change`.
4. Key every row by the agent `id`, never by position, so that React moves existing rows instead of redrawing them.
5. When ranks change, animate each affected row sliding from its old position to its new one over about 800 ms. The overtaking row gets a brief orange highlight; the overtaken row gets none.
6. Animate the count ticking up to its new value, and the bar growing, over the same duration.
7. When an agent enters or leaves the top 3, animate the move between podium and list instead of cutting.
8. Show the movement arrow for 60 seconds after a change, then return to the dash.
9. If a poll fails, keep the last board on screen and retry on the next interval. After 3 consecutive failures, show the StaleBanner with the last-updated time. Remove it automatically on recovery.
10. Keep the last good board in browser storage (wrapped in error handling) so that a page reload during an outage still shows it.
11. Never show a blank screen, a spinner over the board, or a browser error. The first load shows the EmptyState until data arrives.
12. Respect the system “reduce motion” setting by cross-fading instead of sliding.
13. Record a short screen capture of rank 3 overtaking rank 2 in fixture mode. Stop and report.

**Dependencies and CRM questions**

- Phase 2 is approved. Fixture mode means Phase 1 does not have to be live yet.
- Is a delay of up to about 25 seconds between a manager confirming a sale and seeing it on the TV acceptable (10 s CRM cache + 15 s poll)? If not, shorten both intervals.

**Definition of done**

- [ ] In fixture mode, rank 3 visibly slides above rank 2 without the page reloading or any row flickering.
- [ ] Counts and bars animate to their new values; no number jumps.
- [ ] With the network disconnected, the last board stays on screen with the stale banner; reconnecting clears the banner without touching the TV.
- [ ] The page runs for 24 hours in a browser tab with no memory growth and no console errors.

## Phase 4: Deployment and TV kiosk setup

**Objective:** The board running on the office TV all day against the real CRM, starting by itself after a power cut.

**Tasks for Antigravity**

1. Write `docs/deploy.md`: the exact steps to build the React page and host it as a static site, every configuration value, and how to roll back. Do not run the deployment.
2. Propose the address (for example `board.ammar-academy.com`) and list the DNS record needed. Do not change DNS.
3. Serve the page over HTTPS with a `noindex` header so search engines ignore it.
4. Screen access: the TV opens one private URL that carries the key. Opened without the key, the page shows a plain “Not authorised” message and makes no request to the CRM.
5. Write `docs/tv-setup.md`: how to set the TV’s browser or mini-PC to open the URL full-screen at power-on, disable sleep and screensaver, and hide the cursor.
6. Add a nightly automatic page reload at 04:00 so the browser never runs for weeks without a refresh.
7. Turn the fixture switch off and point the page at the live CRM endpoint from Phase 1.
8. Document how to replace the key if it leaks: change one environment variable in the CRM and the URL saved on the TV.
9. Stop and report. Publishing happens only after approval, with the list of exactly what will go live.

**Dependencies and CRM questions**

- Phases 1 and 3 are approved, and the Phase 1 endpoint is live on the CRM.
- What drives the office TV: a smart-TV browser, an Android box or a mini-PC? Smart-TV browsers are often outdated and may not run the page.
- Who adds the DNS record at Namecheap and sets the board’s address in the CRM’s allowed-origin variable?

**Definition of done**

- [ ] The TV shows the real sales agents, and each count matches the CRM.
- [ ] A booking confirmed by a manager in the CRM appears on the TV within the agreed delay, and the ranking re-orders if it changes the order.
- [ ] Powering the TV off and on brings the board back with no keyboard or remote.
- [ ] Opening the address without the key shows “Not authorised”.
- [ ] The CRM behaves exactly as before for every role; its only change is the Phase 1 route.

## Phase 5: Optional additions

**Objective:** Extras that are worth building only after the board has run reliably for at least a week. Each task is separately approvable.

**Tasks for Antigravity**

1. **New-sale moment:** when an agent’s count rises, show a 5-second navy-and-orange banner with the agent’s name. No sound unless asked for.
2. **Views:** rotate between “This month” and “Today” every 30 seconds.
3. **Team total:** one number in the header showing the whole team’s sales count for the month.
4. **Month-end freeze:** on the 25th, hold the final ranking on screen with the winner highlighted until the new period’s first sale.
5. **Instant updates:** replace polling with a live push from the CRM so the board changes within a second or two.

**Dependencies and CRM questions**

- Phase 4 is approved and stable.
- Task 2 needs a per-day count added to the contract.
- Task 5 needs a second small CRM change; it follows the same additive-only, approval-first rules as Phase 1.

**Definition of done**

- [ ] Each approved task works on the TV and is covered by a test.
- [ ] No money amount and no colour outside the three brand tokens was introduced.
