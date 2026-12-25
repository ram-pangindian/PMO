# Resources Module — Baseline Requirements

- **Module:** `resources` (`#/resources`)
- **Current Baseline:** `CR-010` (v1 — Actuals Only, Standalone + Period Capacity Consistency, Logged-Day Capacity & Stable Scrollbar Gutter)
- **Last Updated:** `2026-12-24`

## 1. Purpose
Provide PMO leadership and project managers with actual effort and utilization analytics imported from Jira Tempo CSV worklog exports, separating project work from `Below The Line` overhead and surfacing `Epic` time-logging compliance exceptions.

## 2. Core Business Rules
1. **Standalone Scope (v1):** No database foreign keys or UI links to Gantt `projects`.
2. **Jira Tempo CSV Ingestion:**
   - Parses required/useful columns case-insensitively by first header occurrence (`Issue Key`, `Issue summary`, `Hours`, `Work date`, `Username`, `Full name`, `Period`, `Issue Type`, `Issue Status`, `Project Key`, `Project Name`, `Epic Link`, `Work Description`, `Reporter`, `Billable`, `Label 1`).
   - Tolerates extra/empty columns (e.g., 69-column exports) and duplicate headers (e.g., two `Account` columns).
   - Atomic date-window replacement on re-upload: deletes existing rows within the uploaded CSV's inclusive `[min_work_date, max_work_date]` span and inserts the new batch in a single SQLite transaction.
3. **Capacity & Utilization (`CR-009`):**
   - Standard period capacity = `8.0` hrs × weekdays (`Mon–Fri`) in the active time period (`40.0` hrs/week), anchored strictly to time-based filters (`fiscalYear`, `startDate`, `endDate`) and never altered by non-date filters (`search`, `epicLink`, `projectKey`, `issueType`).
   - Per-person dynamic logged-day capacity = `loggedDays × 8.0` hrs, where `loggedDays` is the distinct `work_date` count for that person within the active time period (unaffected by non-date filters).
   - **Utilization by Person** displays `{loggedCapacityHours}h / {capacityHours}h` in the **Capacity** column with a weekday-entry tooltip and sorts by `loggedCapacityHours`.
   - `Below The Line` (`Issue Type` == `"Below The Line"`, case-insensitive) is excluded from Project Utilization % and reported separately.
   - `Project Utilization % = (Project Hours / Period Capacity Hours) × 100` (rounded to 1 decimal place; safely `0.0%` when period capacity is `0h`).
   - `Epic` exception hours remain included in Project Hours so `Project Hours + BTL Hours = Total Logged Hours`.
   - Threshold bands: `< 70%` Under-utilized, `70%–100%` Healthy, `> 100%` Over-capacity.
4. **Compliance Issues & `Epic` Clocking Exceptions:**
   - Rows with `Issue Type = "Epic"` (case-insensitive) are imported (never rejected) and flagged (`is_epic_exception = 1`).
   - Surfaced via a top warning banner, a non-clickable generalized **Compliance Issues** KPI card (`complianceIssueCount`/`Hours`/`People`), and the **Compliance Exceptions** tab (the redundant `Epic Exceptions Only` filter bar toggle was removed in `CR-008`).
5. **Clickable `Epic Link` Drill-Down & Filter Chip (`CR-008`):**
   - All `Epic Link` cells in *Effort by Epic & Project* (including `(No Epic)` matching empty/whitespace `epic_link`) are clickable, switching directly to *Utilization by Person* while preserving other active filters and displaying a single dismissible `#2B2B2B` Selected Filter Chip.
6. **Role-Based Access Control (`X-PMO-Role`):**
   - `admin`: Import CSV, view Import History, delete import batch, clear all worklogs, full analytics access.
   - `viewer`: Full read-only analytics access; `403 Forbidden` on import/delete endpoints.
7. **Stable Layout & Balanced Right-Edge Scrollbar Spacing (`CR-010` Rev 2):**
   - `.res-workspace` reserves a stable single-edge scrollbar gutter (`scrollbar-gutter: stable;` alongside `overflow-y: auto;`) and bleeds into `.main-viewport`'s right padding (`margin-right: -24px; width: calc(100% + 24px); padding: 4px 12px 32px 4px;` on desktop/tablet; `margin-right: -16px; width: calc(100% + 16px); padding-right: 16px;` at `<= 575px`), producing `0px` horizontal layout shift across tab/filter transitions with symmetric left/right spacing and no disabled scrollbar track on short views.
