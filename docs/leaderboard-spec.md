# Live Sales Leaderboard — Phase 0 Specification & Data Contract

**Status:** Phase 0 complete — awaiting approval before Phase 1 / Phase 2  
**CRM Source Audited (read-only):** `AmmarAcademyOfficial/ammar-academy` (`supabase/migrations/*`, `apps/crm/src/*`)  
**Scope:** Counting rule, exact CRM schema mapping, frozen JSON contract, tie-break rule, refresh intervals, and answers to all Phase 0 questions.

---

## 1. Counting Rule (One Paragraph)

One **sale** is one non-renewal, non-retake, non-withdrawn booking (`public.enrollments` row, excluding `added_as_existing = true`) credited to an active, non-deleted sales agent (`public.profiles.role = 'sales' AND active = true AND deleted_at IS NULL`, **including the Sales Team Leader**) via `enrollments.original_sales_owner_id`, whose **first manager- or accountant-confirmed payment with an uploaded payment screenshot** (`public.payments.status = 'confirmed'` and `receipt_path IS NOT NULL` or a row in `public.payment_receipts`) has a confirmation timestamp (`payments.decided_at`) inside the current **Academy sales month** (26th 00:00:00 through 25th 23:59:59 `Africa/Cairo`). Each qualifying booking counts **once**—subsequent installments on the same booking never create a new sale—and any booking that is deleted, withdrawn (`enrollments.withdrawn_at IS NOT NULL`), has all its confirmed payments reversed (`status = 'reversed'`), or has recorded refunds (`public.refunds.status = 'recorded'`) equal to or exceeding its confirmed payments is removed from the agent’s count.

---

## 2. Exact CRM Schema & Record Mapping

Verified read-only against the live CRM migrations (`supabase/migrations/20261014000001_core_schema.sql` through `20270308000001_support_session_date_edit.sql`) and server queries (`apps/crm/src/server/*`):

| Concept | Exact CRM Table | Exact Column(s) | Notes |
| --- | --- | --- | --- |
| **Booking (Sale unit)** | `public.enrollments` | `id` (`uuid`, PK), `inquiry_id`, `course_id`, `created_at` (`timestamptz`) | Created when an agent records a booking via `record_first_payment` or `save_enrollment`. One lead (`inquiries`) can have multiple enrollments (`additional = true` for 2nd+). |
| **Credited sales agent** | `public.enrollments` | `original_sales_owner_id` (`uuid` → `public.profiles.id`) | Authoritative sales-credit column across Reports, Accounting, Team Targets, and HR Payroll. Preserved if a lead is later reassigned; only changed via `set_enrollment_credit`. Distinct from `created_by` (which can be the team lead or support recording on an agent's behalf). |
| **Booking timestamp** | `public.enrollments` | `created_at` (`timestamptz`) | Recording time of the enrollment. **Not** used for period assignment; period assignment uses the payment confirmation timestamp (`payments.decided_at`). |
| **Payment record** | `public.payments` | `id`, `enrollment_id`, `status` (`pending \| confirmed \| rejected \| reversed`), `kind` (`deposit \| installment \| full`), `method`, `submitted_by`, `submitted_at` | One or more rows per enrollment. Pending, rejected, and reversed rows never count. |
| **Payment screenshot** | `public.payments` + `public.payment_receipts` | Primary: `payments.receipt_path` (`text`, `^receipts/[0-9a-f-]{36}\.(jpg\|png\|webp\|pdf)$`), `receipt_name`, `receipt_mime`, `receipt_size`. Additional (2nd–5th): `payment_receipts.path` (`payment_id`, `sort`). | Stored in the private Supabase Storage bucket `receipts` (or local `RECEIPTS_DIR` in local dev). Non-cash methods enforce a receipt on submit; `method = 'cash'` can have `receipt_path IS NULL` (see Section 6, Decision Flag #2). |
| **Manager confirmation** | `public.payments` | `status = 'confirmed'`, `decided_by` (`uuid` → `profiles.id`), **`decided_at`** (`timestamptz`) | Set by `public.decide_payment` (roles: `manager`, `accountant`) or immediately on insert in `private.record_payment` when a manager or accountant records a payment directly. |
| **Payment reversal** | `public.payments` | `status = 'reversed'`, `reversed_by`, `reversed_at`, `reversal_reason` | Reversing a confirmed payment sets `status = 'reversed'`, immediately removing it from confirmed payments. |
| **Refunds & withdrawals** | `public.refunds` + `public.enrollments` | `refunds.status` (`'recorded'` = paid back), `refunds.amount`, `refunds.outcome` (`'withdraw' \| 'keep'`), `enrollments.withdrawn_at` (`timestamptz`) | When `outcome = 'withdraw'`, `record_refund` sets `enrollments.withdrawn_at = now()`. When `outcome = 'keep'`, `agreed_total` is lowered; if recorded refunds `>=` confirmed payments, the booking is fully refunded. |
| **Sales agent roster** | `public.profiles` | `id`, `full_name`, `role` (`public.app_role`), **`team_lead`** (`boolean`, default `false`), `active` (`boolean`), `deleted_at` (`timestamptz`), `photo_at` (`timestamptz`) | `app_role` enum values: `manager`, `sales`, `support`, `accountant`. Team leader is identified by the boolean flag `profiles.team_lead = true` (enforced to `role = 'sales'` by trigger `profiles_team_lead_only_sales`). `photo_at` is set when a profile photo exists (`20270321000001_profile_photos.sql`). |
| **Agent profile photos** | `private.profile_photos` | `user_id` (`uuid`, PK → `public.profiles.id`), `bytes` (`bytea`, 100 B – 400 KB, cropped 256×256 px), `mime` (`image/jpeg \| image/png \| image/webp`), `updated_at` (`timestamptz`) | Added in `20270321000001_profile_photos.sql` (PR #201). Stored directly in PostgreSQL (`private` schema, not a public storage bucket) and served to signed-in CRM staff via `/api/avatars/<userId>`. Because the TV screen has no CRM session cookie, `GET /api/leaderboard` reads `private.profile_photos` read-only and returns `photo_url` as a self-contained `data:<mime>;base64,...` data URL (or `null` if no photo is uploaded). |
| **Retakes / renewals markers** | `hr.payroll_settings` + `public.enrollments` | `hr.payroll_settings.commission_excluded_totals` (`numeric[]`, default `{700, 1400}`), `enrollments.agreed_total`, `enrollments.additional` (`boolean`), `enrollments.added_as_existing` (`boolean`) | **Important schema finding:** There is currently **no `is_renewal` column** on `public.enrollments` or `public.payments`. See Section 6 (Renewals & Decision Flag #1) for full details. |

---

## 3. Exact Query Logic (In Words)

The read-only `GET /api/leaderboard` endpoint (to be built in Phase 1 using `SELECT` queries only) computes the board as follows:

1. **Compute the current Academy sales month in `Africa/Cairo` time:**
   - Take today’s calendar date in `Africa/Cairo`.
   - Using the CRM’s existing rule (`hr_private.academy_month`, `hr_private.month_from`, `hr_private.month_to`):
     - If today’s day-of-month is **26 or later**, the period runs from the **26th of this calendar month** to the **25th of next calendar month**.
     - If today’s day-of-month is **1 through 25**, the period runs from the **26th of the previous calendar month** to the **25th of this calendar month**.
   - Convert the period to half-open UTC timestamp bounds:
     - `period_start_ts = (period_start at 00:00:00 Africa/Cairo)` (inclusive: `>=`)
     - `period_end_exclusive_ts = ((period_end + 1 day) at 00:00:00 Africa/Cairo)` (exclusive: `<`)

2. **Load the eligible sales agent roster from `public.profiles` (and optional profile photos from `private.profile_photos`):**
   - Select every row where `role = 'sales'`, `active = true`, and `deleted_at IS NULL` (**including** the Sales Team Leader where `team_lead = true`).
   - Read any matching rows from `private.profile_photos` (`user_id`, `mime`, `encode(bytes, 'base64')`) and return `photo_url` as `data:<mime>;base64,<encoded>` (allowing only `image/jpeg`, `image/png`, `image/webp`), or `null` when an agent has no photo. Every eligible agent appears even if their count is `0`.

3. **Identify qualifying bookings (`public.enrollments`) in the current period:**
   - For each enrollment `e` where `e.original_sales_owner_id` is in the eligible roster:
     - Exclude if `e.withdrawn_at IS NOT NULL` (withdrawn via recorded refund).
     - Exclude if `e.added_as_existing = true` (entered as a pre-existing customer rather than a new sale).
     - Exclude renewals / retakes per the approved renewal rule (Section 6: exclude retake totals matching `hr.payroll_settings.commission_excluded_totals` and any renewal marker approved at Phase 0).
     - Find all payments `p` in `public.payments` with `p.enrollment_id = e.id`, `p.status = 'confirmed'`, and a screenshot present (`p.receipt_path IS NOT NULL` or `EXISTS (SELECT 1 FROM public.payment_receipts pr WHERE pr.payment_id = p.id)`).
     - Exclude the enrollment if it has **no** such confirmed, screenshot-backed payment.
     - Exclude the enrollment if it is **fully refunded**: total `amount` of `public.refunds` rows with `enrollment_id = e.id AND status = 'recorded'` is greater than or equal to total `amount` of `public.payments` rows with `enrollment_id = e.id AND status = 'confirmed'`.
     - Compute the booking’s **sale confirmation timestamp** as `first_confirmed_at = MIN(p.decided_at)` across its confirmed, screenshot-backed payments.
     - Keep the booking if and only if `first_confirmed_at >= period_start_ts AND first_confirmed_at < period_end_exclusive_ts`.

4. **Aggregate per agent:**
   - Left-join the qualifying bookings onto the eligible agent roster by `original_sales_owner_id = profile.id`.
   - `sales_count` = `COUNT(DISTINCT e.id)` (0 if none).
   - `last_sale_at` = `MAX(first_confirmed_at)` formatted as ISO 8601 UTC (`YYYY-MM-DDTHH:MM:SSZ`), or `null` if `sales_count = 0`.

5. **Order and serialize:**
   - Sort agents by the tie-break rule (Section 5) and return **only** `period`, `generated_at`, and `agents` (`id`, `name`, `photo_url`, `sales_count`, `last_sale_at`). Never include money amounts, currencies, percentages, customer names, phone numbers, emails, or lead data.

---

## 4. Frozen JSON Data Contract

After Phase 0 approval, this JSON structure is **frozen** for Phases 1 through 4.

```json
{
  "period": {
    "start": "2026-11-26",
    "end": "2026-12-25"
  },
  "generated_at": "2026-12-20T17:49:00Z",
  "agents": [
    {
      "id": "11111111-1111-4111-8111-111111111101",
      "name": "Agent name",
      "photo_url": null,
      "sales_count": 0,
      "last_sale_at": null
    }
  ]
}
```

### Field Specification

| Path | Type | Required | Description & Constraints |
| --- | --- | --- | --- |
| `period` | `object` | Yes | Current Academy sales month bounds in `Africa/Cairo` calendar dates. |
| `period.start` | `string` (`YYYY-MM-DD`) | Yes | Inclusive start date of the sales month (always the 26th). |
| `period.end` | `string` (`YYYY-MM-DD`) | Yes | Inclusive end date of the sales month (always the 25th). |
| `generated_at` | `string` (ISO 8601 UTC) | Yes | Exact UTC timestamp when the CRM produced this payload (`Z` suffix). |
| `agents` | `array<Agent>` | Yes | All active, non-deleted sales agents (`role = 'sales'`, including the Sales Team Leader). May be empty (`[]`) only if no active sales agents exist. The React TV screen displays and ranks every agent returned without client-side role or name filtering. |
| `agents[].id` | `string` (UUID) | Yes | Stable `public.profiles.id`. Used as the React key for row animation. |
| `agents[].name` | `string` | Yes | `public.profiles.full_name` (Arabic or English). |
| `agents[].photo_url` | `string \| null` | Yes | Agent’s profile photo as a `data:<mime>;base64,...` URL read from `private.profile_photos` (or a valid image URL in fixtures), or `null` when no photo is set. The TV screen renders a circular photo with brand rings and falls back to initials in a navy circle when `null` or on image load error. |
| `agents[].sales_count` | `integer` (`>= 0`) | Yes | Count of qualifying bookings confirmed in `period`. |
| `agents[].last_sale_at` | `string \| null` (ISO 8601 UTC) | Yes | Confirmation timestamp (`first_confirmed_at`) of the agent’s most recent counted booking in `period`, or `null` when `sales_count === 0`. |

### Client-Derived Fields (Not in Payload)

The React TV page derives the following fields locally by sorting each poll and comparing against the previous poll by `agent.id`:
- `rank`: `1`-based rank after applying the canonical sort & tie-break rule.
- `previous_rank`: the agent’s `rank` from the previous poll (`null` on initial load or if newly added).
- `rank_change`: `"up" | "down" | "same" | "new"`.

---

## 5. Tie-Break Rule & Refresh Intervals

### Canonical Sort & Tie-Break Order

Both the CRM endpoint and the React TV client apply the exact same deterministic ordering:

1. **`sales_count` descending** (higher count ranks higher).
2. **`last_sale_at` ascending, `null`s last** (when two agents share a positive `sales_count`, the agent who reached that count **first** — i.e., has the earlier `last_sale_at` — ranks higher).
3. **`name` ascending** (case-insensitive Unicode collation, so tied zero-sale agents or identical timestamps appear in stable alphabetical order).
4. **`id` ascending** (final deterministic tie-breaker).

### Refresh & Timing Intervals

| Setting | Default Value | Notes |
| --- | --- | --- |
| CRM in-memory response cache TTL | **10 seconds** | Configurable; can be raised to 30 s if database I/O limits require it. |
| React TV polling interval | **15 seconds** | Configured via build env var (`VITE_POLL_INTERVAL_MS`). |
| Max confirmation-to-TV latency | **~25 seconds** | 10 s CRM cache + 15 s TV poll. |
| Stale banner trigger | **3 consecutive poll failures** (~45 s) | Keeps last board visible, shows `StaleBanner` with `generated_at`, clears automatically on recovery. |
| Rank-change animation duration | **~800 ms** | Row slide, count tick-up, and bar growth; cross-fade when `prefers-reduced-motion` is enabled. |
| Movement arrow visibility | **60 seconds** | Reverts to navy dash after 60 s without a new rank change. |
| Overflow list auto-paging interval | **10 seconds** | Pages rank 4+ automatically when rows exceed one 16:9 screen; top-3 podium stays fixed. |
| Nightly browser reload (Phase 4) | **04:00 `Africa/Cairo`** | Prevents multi-week browser tab drift. |

---

## 6. Answers to All Phase 0 Dependencies & CRM Questions

| Question | Answer / Approved Default | Schema Evidence & Notes |
| --- | --- | --- |
| **Unit of a sale** | **Count bookings (`public.enrollments`), not payments.** One booking with a screenshot-backed confirmed payment = 1 sale. Two bookings from two customers = 2 sales. A second booking by the same customer for a different course = another sale. Later installments on an existing booking do **not** create a new sale; the booking counts once, when its first screenshot-backed payment is confirmed (`MIN(payments.decided_at)`). | `public.enrollments` holds one row per course booking; `public.payments` has a 1-to-many FK (`enrollment_id`). Multiple enrollments per lead are supported since `20261103000001_multi_enrollments.sql`. |
| **Period** | **Academy sales month: 26th to 25th (`Africa/Cairo`), resetting to zero on the 26th at 00:00 Cairo time.** A sale belongs to the period in which the booking’s first screenshot-backed payment was confirmed (`MIN(payments.decided_at)`). | Matches `hr_private.academy_month`, `hr_private.month_from`, and `hr_private.month_to` (`20261124000001_hr_academy_month.sql`). |
| **Renewals** | **Excluded (decided).** *Schema finding — requires confirmation before Phase 1 (see Flag #1 below):* the CRM currently has **no dedicated `is_renewal` column** on `public.enrollments`. Existing explicit marks are: (a) **retakes** via `hr.payroll_settings.commission_excluded_totals` (default `{700, 1400}` EGP), (b) `enrollments.added_as_existing = true` (existing customers added via support/manager workflow), and (c) `enrollments.additional = true` (any 2nd+ enrollment on the same lead, which includes both renewals and second courses). Default proposed for Phase 1 unless changed at approval: exclude retakes (`agreed_total = ANY(commission_excluded_totals)`), exclude `added_as_existing = true`, and exclude repeat enrollments in the same program/course (`additional = true` where the same contact already had an earlier non-withdrawn enrollment in the same `courses.program_id`), while still counting a second booking by the same customer for a **different** program/course. | Verified across all migrations in `supabase/migrations/*.sql` and `apps/crm/src/*`. `public.renewals_list()` (`20270209000001`) only lists packages with `<= 1` session left for support follow-up; it does not tag the new enrollment row. |
| **Cancelled or fully refunded bookings** | **Removed from the count** (agent’s count drops). Excluded whenever the enrollment is deleted, `enrollments.withdrawn_at IS NOT NULL`, all confirmed payments are reversed (`status = 'reversed'`), or recorded refunds (`public.refunds.status = 'recorded'`) total `>=` confirmed payments. Partial refunds where the customer keeps studying (`outcome = 'keep'` and net confirmed paid `> 0`) still count as 1 booking. | `public.refunds` (`20261106000001_refunds.sql`, `20270203000001_refund_process.sql`), `enrollments.withdrawn_at`, and `payments.status = 'reversed'`. |
| **Tie-break** | **Agent who reached the count first ranks higher** (`last_sale_at` ascending), then `name` ascending, then `id` ascending. | Directly computable from `sales_count` and `last_sale_at` in the frozen contract. |
| **Agents with zero sales** | **Shown at the bottom**, so the whole active sales team is always visible (`sales_count: 0`, `last_sale_at: null`). | `LEFT JOIN` from eligible `public.profiles` onto aggregated qualifying enrollments. |
| **Deactivated (and deleted) agents** | **Hidden.** Only profiles with `active = true AND deleted_at IS NULL` appear. | `profiles.active` (`20261014000001`) and `profiles.deleted_at` (`20261125000001`). |
| **Sales Team Leader inclusion (updated)** | **Included alongside regular sales agents (`public.profiles.role = 'sales'`, regardless of `team_lead`).** Both `GET /api/leaderboard` and `leaderboard-screen` display and rank the Sales Team Leader (e.g., Gamal) with their `sales_count` and `photo_url` (or initials fallback). Non-sales roles (`manager`, `support`, `accountant`) remain excluded by `role = 'sales'`. | `profiles.team_lead` was added in `20270124000001_sales_team_lead.sql` (always `role = 'sales'`). Updated after Phase 1 so the Sales Team Leader competes on the live board. |
| **Agent photos** | **Supported via `private.profile_photos` (`bytes`, `mime`) and `public.profiles.photo_at`.** Added in CRM migration `20270321000001_profile_photos.sql` (256×256 px cropped `image/jpeg`, `image/png`, or `image/webp` stored in the `private` schema). `GET /api/leaderboard` returns `photo_url` as a `data:<mime>;base64,...` data URL when present, or `null` when absent. The TV screen renders circular photos framed with brand rings and falls back to **initials in a navy (`#0E0F3B`) circle** whenever `photo_url` is `null` or fails to load. | Verified in `AmmarAcademyOfficial/ammar-academy` commit `e0f6098` (`20270321000001_profile_photos.sql` and `apps/crm/src/app/api/avatars/[userId]/route.ts`). |

---

## 7. Items to Confirm at Phase 0 Approval Gate

Before starting Phase 1, please confirm or adjust these three CRM-verified nuances (otherwise the proposed defaults above apply):

1. **Flag #1 — How renewals should be filtered in Phase 1 (since `enrollments` has no `is_renewal` column):**
   - **Proposed default (no CRM schema change):** Exclude (a) retakes matching `hr.payroll_settings.commission_excluded_totals` (`700`, `1400`), (b) `enrollments.added_as_existing = true`, and (c) `enrollments.additional = true` when the customer already has an earlier enrollment in the **same program** (treating same-program repeat bookings as renewals, while keeping cross-program second bookings as new sales).
   - **Alternative 1:** Exclude **all** `enrollments.additional = true` (simplest, treats every 2nd+ enrollment on a lead as a renewal/existing-customer expansion).
   - **Alternative 2:** Exclude only retakes (`commission_excluded_totals`) + `added_as_existing = true` (closest to existing CRM Reports/Targets).
2. **Flag #2 — Cash payments without an uploaded screenshot:**
   - The CRM requires a screenshot (`payments.receipt_path IS NOT NULL`) for every non-cash method (`bank_transfer`, `instapay`, `mobile_wallet`, `card`, `other`), but allows `method = 'cash'` with `receipt_path IS NULL`.
   - **Proposed default (strict per plan):** Require `receipt_path IS NOT NULL` (or a `payment_receipts` row) for all payments, including cash. (If cash payments confirmed by a manager without a screenshot should also count, please say so.)
3. **Flag #3 — Confirming role (`manager` vs `manager` or `accountant`):**
   - In the live CRM (`decide_payment` and `record_payment`), both `manager` and `accountant` confirm payments and set `status = 'confirmed'` and `decided_at`.
   - **Proposed default:** Count any payment with `status = 'confirmed'` (whether confirmed by a manager or the accountant). If only `decided_by` with `role = 'manager'` should count, please say so.
