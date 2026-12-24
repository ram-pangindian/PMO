# Resources Module — Baseline Requirements

- **Module:** `resources` (`#/resources`)
- **Current Baseline:** `CR-007` (v1 — Actuals Only, Standalone)
- **Last Updated:** `2026-12-24`

## 1. Purpose
Provide PMO leadership and project managers with actual effort and utilization analytics imported from Jira Tempo CSV worklog exports, separating project work from `Below The Line` overhead and surfacing `Epic` time-logging compliance exceptions.

## 2. Core Business Rules
1. **Standalone Scope (v1):** No database foreign keys or UI links to Gantt `projects`.
2. **Jira Tempo CSV Ingestion:**
   - Parses required/useful columns case-insensitively by first header occurrence (`Issue Key`, `Issue summary`, `Hours`, `Work date`, `Username`, `Full name`, `Period`, `Issue Type`, `Issue Status`, `Project Key`, `Project Name`, `Epic Link`, `Work Description`, `Reporter`, `Billable`, `Label 1`).
   - Tolerates extra/empty columns (e.g., 69-column exports) and duplicate headers (e.g., two `Account` columns).
   - Atomic date-window replacement on re-upload: deletes existing rows within the uploaded CSV's inclusive `[min_work_date, max_work_date]` span and inserts the new batch in a single SQLite transaction.
3. **Capacity & Utilization:**
   - Standard capacity = `8.0` hrs × weekdays (`Mon–Fri`) in the active date range (`40.0` hrs/week). When unfiltered, uses `[min_work_date, max_work_date]` of stored worklogs.
   - `Below The Line` (`Issue Type` == `"Below The Line"`, case-insensitive) is excluded from Project Utilization % and reported separately.
   - `Project Utilization % = (Project Hours / Capacity Hours) × 100` (rounded to 1 decimal place).
   - `Epic` exception hours remain included in Project Hours so `Project Hours + BTL Hours = Total Logged Hours`.
   - Threshold bands: `< 70%` Under-utilized, `70%–100%` Healthy, `> 100%` Over-capacity.
4. **`Epic` Clocking Compliance:**
   - Rows with `Issue Type = "Epic"` (case-insensitive) are imported (never rejected) and flagged (`is_epic_exception = 1`).
   - Surfaced via a top warning banner, dedicated KPI card, and Compliance Exceptions tab/filter.
5. **Role-Based Access Control (`X-PMO-Role`):**
   - `admin`: Import CSV, view Import History, delete import batch, clear all worklogs, full analytics access.
   - `viewer`: Full read-only analytics access; `403 Forbidden` on import/delete endpoints.
