# UI/UX Design Spec: CR-011 - Projects Module (Card Catalog), Default Landing Page & "Cancelled" Project Status

## Metadata
- **Source CR:** `docs/change-requests/CR-011.md`
- **Source Plan:** `docs/modules/projects/CR-011-plan.md`
- **Date:** `2026-12-24`
- **Scope Type:** `New Screen`
- **Status:** `Ready for Feasibility Check`

## Layout & Component Specifications
1. **Navigation Rail (`.nav-rail`):** Order: `Projects` (`#/projects`, `Icons.projects()` Grid20Regular) → `Project Gantt Tracker` (`#/gantt`) → `Resources & Utilization` (`#/resources`). Default route: `#/projects`.
2. **Projects Workspace (`.prj-workspace`):** CR-010 Rev 2 balanced right-edge scrollbar (`flex: 1; min-height: 0; overflow-y: auto; scrollbar-gutter: stable; margin-right: -24px; padding: 4px 12px 32px 4px; width: calc(100% + 24px);`; mobile `<= 575px`: `margin-right: -16px; width: calc(100% + 16px); padding: 4px 16px 24px 4px;`).
3. **Toolbar Card (`.toolbar-card.prj-toolbar`):** Row 1: Search (`.search-box`) + Actions (`New Project` admin, `Import Excel` admin, `Export Excel` dropdown admin+viewer). Row 2: Filter cluster (`Fiscal Year` defaulting to `"All FYs"`, SBU, Technology, Charging Type, searchable Client Engagement, Status with `"Cancelled"`, RAG Health, `Reset`) + right-aligned `Sort:` dropdown (`name_asc`, `start_asc`, `updated_desc`).
4. **Card Grid (`.prj-grid` & `.prj-card`):** `4 cols` (`>= 1200px`), `2 cols` (`576px–1199px`), `1 col` (`<= 575px`). Equal-height cards with `4px` top RAG border (`.prj-rag-green` `--color-success`, `.prj-rag-amber` `--color-warning`, `.prj-rag-red` `--color-error`), stretched `.prj-card-title-btn::after` click area, `z-index: 2` `"Jump to Gantt"` footer button, Project Code monospace pill, Status + RAG badges, 2-line clamped Project Name, Client Engagement & Owner, SBU/Technology/Charging Type tags, Planned Date Range + Progress bar (`%`), and Footer (`View / Edit` or `View Details` + `Jump to Gantt`).
5. **Cancelled Status Badge (`.badge-cancelled` in `shell.css`):** `background: var(--color-bg-subtle); color: var(--color-text-muted); border: 1px dashed var(--color-border-strong);`.
6. **Pagination Bar (`.prj-pagination`):** `Items per page:` (`12`/`24`/`48`), `{start} - {end} of {total} Items`, Previous (`<`) / Next (`>`) chevrons.
7. **Empty States:** Distinct Empty Portfolio (`No projects yet` + Admin CTAs) vs. Zero Filter Matches (`No projects match your filters` + `Reset Filters`).
8. **Gantt Deep-Focus Row Highlight (`.gantt-row-highlight` in `gantt.css`):** `2.4s` brand-purple flash animation (`@keyframes ganttRowFocusFlash`) honoring `prefers-reduced-motion: reduce`.


---

## Revision 2 Addendum: Hidden Error Banner & Header Top-Alignment Parity (`FR-6`, `AC-8`)

### Metadata
- **Revision:** `2` *(Date: `2026-12-24`)*
- **Scope Type:** `Minor Modification`
- **Covers:** `FR-6`, `AC-8`
- **Status:** `Approved`

### Exact Visual, CSS & State Specification
1. **Default / Non-Error State (`!state.loadError`):**
   - Markup: `<div id="prj-error-banner" class="hidden"></div>` inside `.prj-workspace`.
   - Defensive CSS: `#prj-error-banner:empty { display: none; }`.
   - Result: `0px` height and `0px` flex gap so `<header class="prj-header">` aligns at the exact `padding-top: 4px` top offset matching `<header class="res-header">` on `#/resources`.
2. **Active Load-Error State (`Boolean(state.loadError)`):**
   - Remove `.hidden`, render `.ds-alert.ds-alert-banner.ds-alert-error` (`role="alert"`) with error message and working `#prj-btn-retry` button.
3. **Error-to-Recovery Transition:**
   - On successful Retry (`state.loadError = ''`), clear `innerHTML` and add `.hidden` so top alignment returns immediately to baseline.
