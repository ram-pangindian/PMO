# CR-007 UI/UX Specification: Resources Module (`#/resources`)

- **Change Request:** `docs/change-requests/CR-007.md`
- **Design System Baseline:** `static/styles/tokens.css` & `static/styles/shell.css` (`Style — Outlined` inputs, Pattern #3 message-only top-right alerts, `#5236AB` primary brand purple, `#E31937` brand red, Source Sans Pro)

---

## 1. Navigation & Shell Integration
- **Left Navigation Rail (`.nav-rail`):**
  - Item 1: **Project Gantt Tracker** (`#/gantt`, existing Gantt icon)
  - Item 2: **Resources & Utilization** (`#/resources`, new Users/Team icon, `title="Resources & Utilization"`)
- **Active State:** Reuses existing `.nav-item.active` styling (left gradient accent bar + `--color-brand-primary-soft` highlight).
- **Page Header / Action Bar:** Matches Gantt toolbar height and visual hierarchy:
  - Left: Module title **"Resources & Utilization"** + active date window badge (e.g., `Nov 30 – Dec 4, 2026 · 5 weekdays · 40h/person`).
  - Right (Admin only; hidden when role is `viewer`):
    - Secondary button: **Import History** (clock/history icon + batch count pill if > 0)
    - Primary button (`--color-brand-primary`): **Import Tempo CSV** (upload icon)

---

## 2. Compliance Callout Banner (Conditional)
- Shown immediately below the filter bar whenever `epicExceptionCount > 0`.
- Surface: `--color-error-bg` (`#F7E6E9`) with left `4px` accent border `--color-error` (`#B00020`), warning triangle icon, concise text:
  - e.g., **"Compliance Alert: 4 time entries (10.0 hrs) logged directly on Epic tickets by 1 resource."**
  - Right-aligned action button: **"View Exceptions"** (switches directly to the Compliance Exceptions tab).

---

## 3. KPI Summary Strip (5 Cards, Responsive Grid)
5-column equal grid on desktop (`repeat(5, minmax(0, 1fr))`), 3-column on tablet (`<= 991px`), 1–2 column on mobile (`<= 575px`):
1. **Total Hours Logged:** Primary metric (e.g., `1,335.0 h`) + subtext (`Project 713.75 h + BTL 621.25 h`).
2. **Active Resources:** Count (e.g., `35`) + subtext (`40.0 h capacity / person`).
3. **Project Utilization %:** Percentage (e.g., `51.0%`) with semantic threshold pill + subtext (`Excludes Below The Line`).
4. **Below The Line Hours:** Metric (e.g., `621.25 h`) + subtext (`89 entries · Holidays / Overhead`).
5. **Epic Exceptions:** Count (e.g., `4`) + subtext (`10.0 h · 1 resource`). Styled with `--color-error` border & `--color-error-bg` tint when `> 0`; neutral `--color-success` check when `0`.

---

## 4. Filter Bar (`Style — Outlined`)
Compact horizontal bar on `#FFFFFF` surface (`border: 1px solid var(--color-border-subtle)`):
- **Fiscal Year** dropdown (`All`, `FY26`, `FY27`, …)
- **Date Range** picker (reuses `static/js/shared/dateRange.js` popover)
- **Jira Project** dropdown (`All Projects`, `PHAUTODEV`, `PHGHRMSAD`, …)
- **Issue Type** dropdown (`All Types`, `Task`, `Below The Line`, `Story`, `Epic`, `Service Operation`, …)
- **Resource Search** input (`Search name or email…`)
- **Epic Exceptions Only** toggle chip (`--color-error` active state)
- **Reset Filters** subtle button

---

## 5. Tabbed Analytics Workspace
Clean tab bar with active bottom underline (`--color-brand-primary`) and item counts:
1. **Utilization by Person** *(default tab)*:
   - Sortable table columns: `Resource` (Full Name + muted email), `Project Hrs`, `Below The Line Hrs`, `Total Hrs`, `Capacity Hrs`, `Project Utilization` (numeric % + horizontal bar + status pill), `Exceptions` (red pill badge if `> 0`, else `—`).
   - **Utilization Bar Color Bands (Confirmed):**
     - `< 70%` (**Under-utilized**): `--color-warning` (`#F1A425`) bar, `--color-badge-warning-bg` pill (`--color-warning-dark` text).
     - `70% – 100%` (**Healthy**): `--color-success` (`#1AB977`) bar, `--color-badge-success-bg` pill (`--color-success-dark` text).
     - `> 100%` (**Over-capacity**): `--color-error` (`#B00020`) bar (capped visually at 100% track width with over-capacity label), `--color-badge-error-bg` pill (`--color-error-dark` text).
2. **Effort by Epic & Project**:
   - Split 2-section layout (or stacked cards):
     - **Effort by Epic Link:** Epic Name (`(No Epic)` styled muted italic), Project Key badge, Entries, Project Hrs, BTL Hrs, Total Hrs, and % of Total Effort mini-bar.
     - **Effort by Jira Project:** Project Key, Project Name, Active People, Project Hrs, BTL Hrs, Total Hrs, and % Share bar.
3. **Compliance Exceptions (`N`)**:
   - Focused table of all `Issue Type = "Epic"` rows: `Work Date`, `Resource`, `Issue Key` (monospace pill), `Issue Summary`, `Project Key`, `Hours`, `Work Description`.
   - Empty state when `0` exceptions: green checkmark message ("No Epic clocking violations found for the selected filters.").

---

## 6. Modals (Admin Only)
- **Import Tempo CSV Modal:**
  - Drag-and-drop zone + `.csv` file picker (reusing `.dropzone` visual language).
  - Concise info note: *"Re-uploading a CSV automatically replaces existing worklogs within the uploaded file's date range to prevent double-counting."*
  - Action footer: `Cancel` + `Import Worklogs` (loading state during upload).
- **Import History Modal:**
  - Lists past CSV uploads (`File Name`, `Uploaded`, `Date Range`, `Rows`, `Total Hours`, `Delete` icon button per row).
  - Footer includes a destructive secondary button **"Clear All Data"** (triggers shared confirmation modal) and **"Close"**.
