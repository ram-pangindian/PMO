# UI/UX Design Spec: CR-008 - Resources UX Refinements, Epic Drill-Down Chips & Global Bottom-Right Toasters

## Metadata
- **Source CR:** `docs/change-requests/CR-008.md`
- **Source Plan:** `docs/modules/resources/CR-008-plan.md` *(Feasibility alignment pending)*
- **Date:** `2026-12-24`
- **Scope Type:** `Minor Modification`
- **Status:** `Ready for Feasibility Check`
- **Docs Loaded:** `Roles/UIUX/README.md`, `Roles/UIUX/foundations/colors.md`, `Roles/UIUX/foundations/typography.md`, `Roles/UIUX/foundations/spacing.md`, `Roles/UIUX/components/chips.md`, `Roles/UIUX/components/data-tables.md`, `Roles/UIUX/components/alerts.md`

---

## Purpose & AC Traceability
- **Purpose:** Refine the Resources analytics experience (`#/resources`) with clickable `Epic Link` drill-down visualized by a dismissible Selected Filter Chip, generalize the Compliance Issues KPI while removing the redundant toggle, standardize Resources DataTable headers without altering row styling or manual CSS edits, and relocate timed toaster alerts to the bottom-right globally.
- **Covers ACs:** `AC-2`, `AC-3`, `AC-4`, `AC-5`, `AC-6` *(Note: `AC-1` is a functional bug fix on the existing Work Date Range control with no visual token changes).*

---

## Layout & Hierarchy
Preserves the existing `#/resources` viewport-locked App Shell (`static/styles/shell.css`) and `.res-workspace` vertical flow (`gap: 16px`), modifying only the targeted regions below:

1. **Page Header (`.res-header`):** Unchanged layout (`Resources & Utilization` title + Admin `Import History` / `Import Tempo CSV` buttons). Remove dead `rangeLabel` calculation and unused `.res-window-pill` CSS rule.
2. **Filter Bar (`.res-filter-bar`):** Contains 5 outlined `44px` controls (`Fiscal Year`, `Work Date Range`, `Jira Project`, `Issue Type`, `Search`) plus `.res-filter-actions` containing **only** the conditional `Reset` button (`#res-reset-filters`). The `Epic Exceptions Only` toggle button (`#res-epic-toggle`) is **removed**.
3. **Active Epic Filter Chip Bar (`.res-active-chips-row`) — *NEW, Conditional*:** Rendered **immediately below `.res-filter-bar`** and **above** the Compliance Banner / KPI Grid **only when `epicLink` is active**. Uses `margin-top: -8px` inside `.res-workspace` (`16px` parent gap) so visual spacing below the filter bar is `8px` (visually grouping it with filters) while preserving `16px` separation above the banner/KPIs. Zero vertical footprint when inactive.
4. **Compliance Alert Banner (`.res-compliance-banner`):** Unchanged placement and visual treatment (shown when `complianceIssueCount > 0`; `View Exceptions` button remains the primary jump action).
5. **KPI Summary Grid (`.res-kpi-grid`):** 5-column desktop grid unchanged; 5th card is renamed to **Compliance Issues** (non-clickable).
6. **Tabbed Analytics Card (`.res-tabs-card`):** 3 tabs unchanged (`Utilization by Person`, `Effort by Epic & Project`, `Compliance Exceptions`). All 4 `.res-table` instances receive **header-only** DataTable standardization; `Epic Link` cells in *Effort by Epic Link* become interactive drill-down buttons.
7. **Global Toaster Stack (`.toast-container`):** Fixed overlay relocated from top-right to **bottom-right** globally across all routes (`#/gantt`, `#/resources`).

---

## Detailed Component Specifications

### 1. Clickable `Epic Link` Cells (*Effort by Epic & Project* → *Effort by Epic Link* Table)
- **Target Scope:** First column (`Epic Link`) of every row in the *Effort by Epic Link* panel (`_renderEffortTab`), **including `(No Epic)`**.
- **Element & Semantics:**
  - Native `<button type="button" class="res-epic-link-btn">` inside `<td>`.
  - Add `.is-no-epic` modifier class when `e.epicLink === '(No Epic)'`.
  - Add `.is-active-epic` modifier class if the row matches the currently active `epicLink` filter.
  - Data attribute: `data-epic-link` carrying the exact Epic value (or the blank/`(No Epic)` sentinel agreed in the technical plan).
  - ARIA label:
    - Named Epic: `aria-label="Filter Utilization by Person by Epic: {epicLink}"`
    - Unassigned: `aria-label="Filter Utilization by Person by worklogs with no Epic"`
- **Exact Visual Tokens:**
  - **Reset & Layout:** `background: transparent; border: none; padding: 0; margin: 0; display: inline; text-align: left; cursor: pointer;`
  - **Typography:** `font-family: var(--font-family-base); font-size: 14px; font-weight: 400; line-height: 1.4;`
  - **Default:** `color: var(--color-brand-primary)` (`#5236AB`); `text-decoration: none;`
  - **Hover:** `color: var(--color-brand-primary-dark)` (`#200A58`); `text-decoration: underline; text-underline-offset: 2px;`
  - **Active / Pressed:** `color: var(--color-brand-primary-pressed)` (`#3A2679`); `text-decoration: underline; text-underline-offset: 2px;`
  - **Focus-Visible:** `outline: 2px solid var(--color-brand-primary); outline-offset: 2px; border-radius: var(--radius-sm); text-decoration: underline;`
  - **Disabled:** `color: var(--color-text-disabled)` (`#A8A8A8`); `text-decoration: none; cursor: not-allowed;`
  - **`(No Epic)` Modifier (`.res-epic-link-btn.is-no-epic`):** `font-style: italic;` — retains `#5236AB` default / `#200A58` hover-underline link styling so clickability is unmistakable.
  - **Active Filter Match (`.res-epic-link-btn.is-active-epic`):** `font-weight: 600;` (subtle emphasis if user switches back to the Effort tab while that Epic is filtered).

---

### 2. Selected Filter Chip (Active `Epic Link` Only)
- **Design System Ref:** `Roles/UIUX/components/chips.md` (Filter Chips — Selected state).
- **Visibility Rule:** Rendered **only** when `this._filters.epicLink` is active. Non-Epic filters (`fiscalYear`, `startDate`/`endDate`, `projectKey`, `issueType`, `search`) do **not** render chips. Must remain visible and dismissible even when combined filters return `0` rows.
- **Container (`.res-active-chips-row`):**
  - Placement: Directly below `.res-filter-bar`, above `.res-compliance-banner` / `.res-kpi-grid`.
  - Layout: `display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: -8px; padding: 0 2px;`
  - Landmark: `<div class="res-active-chips-row" role="region" aria-label="Active Epic filter">`
  - Prefix label (`.res-active-chips-label`): `Active filter:` — `font-size: 13px; font-weight: 600; color: var(--color-text-primary);` (`#333333`).
- **Chip Markup:**
  ```html
  <button
    type="button"
    id="res-epic-chip"
    class="ds-filter-chip is-selected"
    aria-label="Remove Epic filter: {displayLabel}"
  >
    <span class="ds-filter-chip-label">Epic: {displayLabel}</span>
    <span class="ds-filter-chip-close" aria-hidden="true">{Icons.dismiss()}</span>
  </button>
  ```
  *(where `{displayLabel}` is `(No Epic)` for blank/unassigned worklogs or the exact `epicLink` string).*
- **Exact Visual Tokens:**
  - **Shape:** `border-radius: var(--radius-pill)` (`9999px`)
  - **Dimensions:** `min-height: 30px; padding: 4px 12px; max-width: 100%;`
  - **Layout:** `display: inline-flex; align-items: center; gap: 6px;`
  - **Typography:** `font-family: var(--font-family-base); font-size: 13px; font-weight: 600; line-height: 1.3;`
  - **Label Truncation (`.ds-filter-chip-label`):** `overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 340px;` (mobile `< 576px`: `max-width: calc(100vw - 110px);`). Add `title="Epic: {displayLabel}"` on the button so truncated names are readable on hover.
  - **Trailing `×` Icon (`.ds-filter-chip-close`):** Fluent UI `Dismiss` (`Icons.dismiss()`), scaled to `12px × 12px` (`width: 12px; height: 12px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; color: #FFFFFF;`).
  - **States:**
    | State | Background | Text / Icon Color | Border / Outline | Cursor |
    |---|---|---|---|---|
    | **Selected (Default)** | `#2B2B2B` | `#FFFFFF` | `border: none;` | `pointer` |
    | **Hover** | `#1C1C1C` (`--color-text-strong`) | `#FFFFFF` | `border: none;` | `pointer` |
    | **Active / Pressed** | `#151515` (CGI Gray 900) | `#FFFFFF` | `border: none;` | `pointer` |
    | **Focus-Visible** | `#2B2B2B` | `#FFFFFF` | `outline: 2px solid #5236AB; outline-offset: 2px;` | `pointer` |
    | **Disabled** | `#EFEFEF` (`--color-border-subtle`) | `#A8A8A8` (`--color-text-disabled`) | `border: none;` | `not-allowed` |

---

### 3. Compliance Issues KPI Card & Filter Bar Toggle Removal
- **Filter Bar Removal:**
  - Delete `#res-epic-toggle` (`Epic Exceptions Only`) button from `_renderFilters()`.
  - Delete `.res-toggle-chip`, `.res-toggle-chip:hover`, and `.res-toggle-chip.active` from `static/styles/modules/resources.css`.
  - Keep `#res-reset-filters` (`Reset`) button in `.res-filter-actions`, shown whenever any filter is active (including `epicLink`).
- **KPI Card (`5th <article class="res-kpi-card">` in `.res-kpi-grid`):**
  - **Interactivity:** Strictly **non-clickable** (`<article>`, no `role="button"`, no `tabindex`, no click handler, no hover cursor/border change).
  - **Title (`.res-kpi-label`):** `Compliance Issues` (12px, SemiBold `600`, uppercase, `letter-spacing: 0.03em`, `var(--color-text-muted)` `#5C5C5C`).
  - **Primary Metric (`.res-kpi-value`):** `{complianceIssueCount}` (`24px`, SemiBold `600`, `line-height: 1.2`).
  - **Subtext (`.res-kpi-sub`, `12px`, Regular `400`, `#5C5C5C`):**
    - `count === 0`: `No compliance issues`
    - `count > 0`: `{N} {N === 1 ? 'issue' : 'issues'} · {H} h · {P} {P === 1 ? 'resource' : 'resources'}`
  - **States:**
    - **OK (`count === 0`, `.res-kpi-ok`):** Surface `var(--color-bg-surface)` (`#FFFFFF`), `border: 1px solid var(--color-border-subtle)` (`#EFEFEF`), `border-left: 3px solid var(--color-success)` (`#1AB977`), value `var(--color-text-strong)` (`#1C1C1C`).
    - **Danger (`count > 0`, `.res-kpi-danger`):** Surface `var(--color-error-bg)` (`#F7E6E9`), `border: 1px solid var(--color-error)` (`#B00020`), value `var(--color-error)` (`#B00020`).
  - **Exception Navigation:** Continues via the **Compliance Exceptions** tab (`#res-tab-exceptions`, count pill `{complianceIssueCount}`) and the Compliance Alert banner's `View Exceptions` button (`#res-jump-exceptions`).

---

### 4. DataTable Headers Only (All Resources Tables)
- **Design System Ref:** `Roles/UIUX/components/data-tables.md`.
- **Applies To:** All 4 `.res-table` tables (*Utilization by Person*, *Effort by Epic Link*, *Effort by Jira Project*, *Compliance Exceptions*).
- **Header-Only Changes:**
  - **Header Container (`.res-table thead`):**
    - Remove `position: relative;` and remove `.res-table thead::after` (fixes horizontal scroll clipping/misalignment).
    - Apply a continuous full-table-width `2px` brand gradient bottom divider via CSS background on `<thead>`:
      ```css
      .res-table thead {
        background-color: var(--color-bg-surface);
        background-image: var(--color-gradient-brand);
        background-repeat: no-repeat;
        background-size: 100% 2px;
        background-position: 0 100%;
      }
      ```
  - **Header Cells (`.res-table thead th`):**
    - `background: transparent;`
    - `padding: 10px 12px 12px;`
    - `font-size: 16px; font-weight: 600; color: var(--color-text-primary);` (`#333333`).
    - `text-transform: none; letter-spacing: normal; white-space: nowrap; vertical-align: middle;`
    - **Alignment:** Left-aligned by default (`text-align: left;`); numeric column headers (`th.num`) right-aligned (`text-align: right;`).
  - **Sort Buttons (`.res-sort-btn`):**
    - Inherits `16px`, SemiBold `600`, `#333333`, sentence/title case.
    - Hover: `color: var(--color-brand-primary)` (`#5236AB`).
    - Focus-Visible: `outline: 2px solid var(--color-brand-primary); outline-offset: 2px; border-radius: var(--radius-sm);`.
- **Explicit Preservation Rules (DO NOT MODIFY):**
  - Do **NOT** modify `.res-table tbody td` (preserve existing row height, `10px 12px` padding, row borders, backgrounds, and hover behavior).
  - Do **NOT** modify `.res-person-name` (`font-weight: 400; color: var(--color-brand-primary);`).
  - Do **NOT** modify manual edits in `static/styles/shell.css` (bordered `.badge-default/.badge-info/.badge-success/.badge-warning/.badge-error` variants and `.brand-pmo`).

---

### 5. Global Bottom-Right Timed Toaster Alerts
- **Design System Ref:** `Roles/UIUX/components/alerts.md` (updated to make bottom-right the default toaster placement).
- **Target File:** `static/styles/shell.css` (`.toast-container`) and `static/js/shared/alerts.js` (docblock comment update).
- **Exact Positioning & Stacking Rules:**
  - **Desktop & Tablet (`>= 576px`):**
    ```css
    .toast-container {
      position: fixed;
      top: auto;
      bottom: 24px;
      right: 24px;
      z-index: 600;
      display: flex;
      flex-direction: column-reverse;
      gap: 8px;
      width: 380px;
      max-width: calc(100vw - 32px);
      pointer-events: none;
    }

    .toast-container .ds-alert {
      pointer-events: auto;
    }
    ```
  - **Mobile (`< 576px`):**
    ```css
    @media (max-width: 575px) {
      .toast-container {
        top: auto;
        bottom: 16px;
        left: 16px;
        right: 16px;
        width: auto;
      }
    }
    ```

---

## Accessibility (WCAG 2.1 AA)
- All `Epic Link` cells and `#res-epic-chip` are native `<button type="button">` elements reachable via `Tab` and activatable via `Enter` / `Space`.
- `#res-epic-chip` also supports `Backspace` / `Delete` to dismiss, and restores focus to `#res-tab-{activeTab}`.
- Visible `2px solid #5236AB` (`outline-offset: 2px`) focus ring on all interactive buttons, chips, and sortable table headers.
- Contrast: Epic Link `#5236AB` on `#FFFFFF` (`7.5:1`), Filter Chip `#FFFFFF` on `#2B2B2B` (`14.2:1`), Table Header `#333333` on `#FFFFFF` (`12.6:1`).

---

## Design System Docs & Cleanup Checklist
- [ ] Index `Roles/UIUX/components/chips.md` under `### Components` in `Roles/UIUX/README.md`.
- [ ] Update `Roles/UIUX/components/alerts.md` Placement Types table to set **bottom-right** as the default Toaster Alert placement.
- [ ] Remove unused `.res-window-pill` and `.res-toggle-chip*` CSS rules from `static/styles/modules/resources.css` and unused `rangeLabel` calculation from `static/js/modules/resources/view.js`.
- [ ] Verify untouched preservation of `.res-table tbody td`, `.res-person-name`, and manual `static/styles/shell.css` badge / `.brand-pmo` rules.

---

## Handoff
- **Status:** `Ready for Feasibility Check`
- **Next Role:** **Planner Agent** *(Confirm technical feasibility and align tasks in `docs/modules/resources/CR-008-plan.md` before Developer execution)*
