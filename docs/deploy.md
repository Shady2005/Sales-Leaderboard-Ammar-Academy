# Live Sales Leaderboard — Deployment Guide

> **Publishing rule:** Nothing in this guide runs automatically. Every Git commit, merge, DNS edit, environment variable update, and deployment is performed manually by the owner after explicit approval.

---

## 1. Proposed Address & DNS Record

- **Proposed address:** `https://board.ammar-academy.com`
- **Private TV URL format:** `https://board.ammar-academy.com/#key=<LEADERBOARD_API_KEY>`
  - Using the URL hash (`#key=...`) keeps the key out of HTTP server access logs and `Referer` headers. (`?key=...` is also supported if a TV browser strips fragments.)
  - Opening `https://board.ammar-academy.com/` **without the key** displays a plain **“Not authorised”** screen and makes **zero** network requests to the CRM.

### DNS Record to Add at Namecheap (Do Not Apply Until Approved)

| Type | Host | Value | TTL |
| --- | --- | --- | --- |
| `CNAME` | `board` | `<static-host-target>` (provided by DigitalOcean App Platform Static Site or Cloudflare Pages when you add the custom domain) | Automatic (or 300 s) |

HTTPS certificate provisioning is handled automatically by DigitalOcean App Platform or Cloudflare Pages once the `CNAME` resolves.

---

## 2. Exact Environment Variables & Configuration Values

### A. CRM (`crm.ammar-academy.com` — DigitalOcean App Platform)

Add two environment variables to the existing CRM app (`apps/crm`) **before or alongside** merging the Phase 1 route:

| Variable | Example / Format | Secret? | Purpose |
| --- | --- | --- | --- |
| `LEADERBOARD_API_KEY` | 32+ random bytes (e.g. `openssl rand -base64 32` or `openssl rand -hex 32`) | **Yes (encrypted)** | Verified via constant-time `Authorization: Bearer <key>` on `GET /api/leaderboard`. |
| `LEADERBOARD_ALLOWED_ORIGIN` | `https://board.ammar-academy.com` | No | Exact browser origin allowed by CORS (`Access-Control-Allow-Origin`). Never use `*`. |

### B. Leaderboard Static Site (`leaderboard-screen/` build variables)

Set these build-time variables on the static site host (none of them are secrets—the screen key is **never** baked into the JavaScript bundle):

| Variable | Value | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `https://crm.ammar-academy.com/api/leaderboard` | Live read-only CRM endpoint. |
| `VITE_POLL_INTERVAL_MS` | `15000` | Poll interval in milliseconds (15 seconds). |
| `VITE_FIXTURE_MODE` | `false` | Disables fixture alternation and enforces the screen key gate. |

---

## 3. Search Engine Blocking (`noindex`) & Security Headers

The built static site enforces search-engine exclusion and key privacy at three layers:

1. **HTML meta tag** (`leaderboard-screen/index.html`): `<meta name="robots" content="noindex, nofollow" />`
2. **Robots file** (`leaderboard-screen/public/robots.txt`): `User-agent: *` / `Disallow: /`
3. **HTTP response headers:**
   - `leaderboard-screen/public/_headers` (automatically applied by Cloudflare Pages / Netlify and copied into `dist/_headers`)
   - `leaderboard-screen/vercel.json` (automatically applied if hosted on Vercel)
   - On **DigitalOcean App Platform Static Site**, also add the following custom response headers under **Component → Settings → Custom Headers** (or `app.yaml` `static_sites[].routes`):
     - `X-Robots-Tag: noindex, nofollow`
     - `Referrer-Policy: no-referrer`
     - `X-Content-Type-Options: nosniff`
     - `X-Frame-Options: DENY`

---

## 4. Step-by-Step Build & Static Hosting Procedure

### Step 1 — Publish Phase 1 on the CRM (`AmmarAcademyOfficial/ammar-academy`)
1. Review the diff in `apps/crm`: only two new files (`apps/crm/src/app/api/leaderboard/route.ts` and `apps/crm/tests/db/leaderboard.test.ts`), zero migrations, zero changes to existing CRM code.
2. Add `LEADERBOARD_API_KEY` (encrypted) and `LEADERBOARD_ALLOWED_ORIGIN=https://board.ammar-academy.com` in DigitalOcean App Platform for the CRM service.
3. Commit, push, and merge the Phase 1 branch into `main` so DigitalOcean deploys the CRM.
4. Verify the live CRM endpoint before touching the TV:
   ```bash
   # Must return 401 Unauthorized:
   curl -i https://crm.ammar-academy.com/api/leaderboard

   # Must return 200 OK with the frozen Phase 0 JSON shape (names + sales_count only):
   curl -i -H "Authorization: Bearer <LEADERBOARD_API_KEY>" https://crm.ammar-academy.com/api/leaderboard
   ```
5. Confirm every agent's count matches a manual check in the CRM for the current Academy sales month (26th–25th).

### Step 2 — Build & Host the Static Site (`Sales-Leaderboard-Ammar-Academy/leaderboard-screen`)

#### Local build verification
```bash
cd leaderboard-screen
npm ci
npm test
npm run build
```
Output is a pure static bundle in `leaderboard-screen/dist/`.

#### Option A (Recommended — same provider as CRM): DigitalOcean App Platform Static Site
1. In DigitalOcean App Platform, click **Create App** → connect the `Sales-Leaderboard-Ammar-Academy` GitHub repository (`main` branch).
2. Set component type to **Static Site**:
   - **Source Directory:** `leaderboard-screen`
   - **Build Command:** `npm ci && npm run build`
   - **Output Directory:** `dist`
   - **Index Document:** `index.html`
3. Add build-time environment variables:
   - `VITE_API_URL=https://crm.ammar-academy.com/api/leaderboard`
   - `VITE_POLL_INTERVAL_MS=15000`
   - `VITE_FIXTURE_MODE=false`
4. Add the custom HTTP response headers from Section 3 (`X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: no-referrer`, etc.).
5. Add custom domain `board.ammar-academy.com` → copy the CNAME target and add the Namecheap CNAME record (Section 1).
6. Wait for HTTPS certificate to turn active.

#### Option B: Cloudflare Pages
1. Connect the `Sales-Leaderboard-Ammar-Academy` repository.
2. **Root directory:** `leaderboard-screen` · **Build command:** `npm ci && npm run build` · **Build output directory:** `dist`.
3. Add the three `VITE_*` variables above. (`public/_headers` is applied automatically.)
4. Attach custom domain `board.ammar-academy.com` via Namecheap CNAME.

### Step 3 — Post-Deploy Smoke Checks
1. Open `https://board.ammar-academy.com/` (no key) in a private browser window → confirm it shows **“Not authorised”** and DevTools Network tab shows **0 requests** to `crm.ammar-academy.com`.
2. Check response headers:
   ```bash
   curl -I https://board.ammar-academy.com/
   ```
   Confirm `HTTP/2 200`, `x-robots-tag: noindex, nofollow`, and valid HTTPS.
3. Open `https://board.ammar-academy.com/#key=<LEADERBOARD_API_KEY>` → confirm real sales agents load, counts match CRM, and confirming a test booking updates the board within ~25 seconds.

---

## 5. Key Rotation Procedure (If the Private URL Leaks)

Replacing the key requires **zero code changes and zero rebuilds**:

1. Generate a new 32-byte random secret:
   ```bash
   openssl rand -hex 32
   ```
2. In DigitalOcean App Platform → CRM service → Environment Variables, replace `LEADERBOARD_API_KEY` with the new value and save (the CRM restarts cleanly with the new key; the old key immediately returns `401`).
3. On the office TV kiosk (see [tv-setup.md](file:///c:/Users/Ammar%20Adel/Desktop/sales-leaderboard-ammaracademy/Sales-Leaderboard-Ammar-Academy/docs/tv-setup.md)), update the saved startup URL to:
   `https://board.ammar-academy.com/#key=<NEW_LEADERBOARD_API_KEY>`
4. Restart the TV browser / mini-PC and verify the live board loads.

---

## 6. Rollback Procedure

- **Static site rollback:** In DigitalOcean App Platform (or Cloudflare Pages), open **Deployments** and click **Rollback** to the previous static build (or delete the static site component). The CRM is completely unaffected.
- **CRM endpoint rollback:**
  - *Immediate kill switch (no code deploy):* Remove or clear `LEADERBOARD_API_KEY` in DigitalOcean App Platform environment variables → `GET /api/leaderboard` immediately rejects every request with `401`.
  - *Full code revert:* Revert the single Phase 1 commit removing `apps/crm/src/app/api/leaderboard/route.ts` and `apps/crm/tests/db/leaderboard.test.ts` and redeploy. No database migration exists to roll back.
