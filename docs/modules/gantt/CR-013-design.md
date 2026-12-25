# UI/UX Design Spec: CR-013 - Resources Leaver Filtering, Gantt Outlined Layout & Zoom/Resize Enhancements, and Static Global Header Title

## Metadata
- **Source CR:** `docs/change-requests/CR-013.md`
- **Source Plan:** `docs/modules/gantt/CR-013-plan.md`
- **Date:** `2026-12-25`
- **Scope Type:** `Redesign` *(Gantt header/filter bar & zoom)* + `Minor Modification` *(Resources leaver filter, Gantt column resizer, Global header title)*
- **Status:** `Approved`
- **Docs Loaded:** `Roles/UIUX/README.md`, `Roles/UIUX/components/buttons.md`, `Roles/UIUX/components/form-inputs.md`, `Roles/UIUX/layout/app-shell.md`, `static/styles/tokens.css`, `static/styles/shell.css`, `static/styles/modules/projects.css`, `static/styles/modules/gantt.css`, `static/styles/modules/resources.css`

## Purpose & AC Traceability
- **Purpose:** Specify exact layout hierarchy, design tokens, interactive states, accessibility semantics, and responsive rules for: (1) the non-destructive **"Include leavers?"** filter on `#/resources`, (2) the `#/projects`-aligned **`#/gantt`** page header, 2-row `Style — Outlined` filter card, streamlined actions, and `Go to Projects` empty state, (3) the 5-segment **`D | W | M | QTR | FY`** Toggle Button Group and Day/Week timeline scales, (4) the draggable & persisted **`Project / Lifecycle Phase`** column resizer, and (5) the static **`CGI | PMO PLATFORM`** global header title.
- **Covers ACs:** `AC-1`, `AC-2`, `AC-3`, `AC-4`, `AC-5`, `AC-6`, `AC-7`

---

## Layout & Hierarchy

### 1. Global Header Static Title (`All Routes`)
- **Container / Shell:** Fixed `64px` `.global-header` inside `.app-shell` (`layout/app-shell.md`).
- **Structure (`.header-left`):**
  - `[Mobile Hamburger (<992px)]` → `[CGI Brand Mark]` → `[1px Vertical Divider]` → `[Static Title: PMO PLATFORM]`
  - Render literal uppercase text `PMO PLATFORM` inside `<h1 class="app-title">PMO PLATFORM</h1>` with `text-transform: uppercase;` preserved as defense-in-depth.
  - Typography remains unchanged from `shell.css`: `font-size: 16px; font-weight: 600; color: var(--color-text-primary); letter-spacing: 0.03em;`.
  - Remove per-route dynamic title mutation across `#/projects`, `#/gantt`, and `#/resources`.

### 2. Resources — "Include leavers?" Control (`#/resources`)
- **Container / Shell:** Existing `.res-filter-bar` card (`background: var(--color-bg-surface); border: 1px solid var(--color-border-subtle); border-radius: var(--radius-md); padding: 14px 16px; display: flex; align-items: center; gap: 12px; flex-wrap: wrap;`).
- **Placement & Alignment:**
  - Place the **"Include leavers?"** checkbox control inside `.res-filter-actions` immediately to the **left** of the `Reset` button (`.res-reset-btn`), separated by `gap: 12px`.
  - `.res-filter-actions` remains right-aligned (`margin-left: auto; display: flex; align-items: center; gap: 12px; flex-wrap: wrap;`).
  - Use the existing Design System Checkbox with Circular Halo (`.ds-checkbox-label` + `.ds-checkbox-halo` from `shell.css` / `components/form-inputs.md`), scoped with modifier `.res-leavers-toggle` (`height: 44px; gap: 4px; padding-right: 4px; white-space: nowrap; flex-shrink: 0;`) so it aligns flush vertically with the adjacent `44px` outlined filter controls and `44px` `Reset` button.
- **Hierarchy:** Keep `.res-filter-bar` mounted whenever worklogs exist in the database—even if all matching worklogs belong to excluded leavers—so users can see and toggle **"Include leavers?"** above the inline empty-filter state.

### 3. Gantt Chart Page Header & Outlined 2-Row Filter Card (`#/gantt`)
- **Container / Shell:** Viewport-locked `.main-viewport` (`display: flex; flex-direction: column; gap: 12px; overflow: hidden;`). Both `.gantt-header` and `.gantt-filter-card` use `flex-shrink: 0;` directly above `.gantt-container` (`flex: 1; min-height: 0;`).
- **Page Header (`.gantt-header`):** Mirrors `.prj-header` / `.res-header` identically:
  - Layout: `display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; flex-shrink: 0;`
  - Left (`.gantt-header-left`): `<h2 class="gantt-page-title">Gantt Chart</h2>` (`margin: 0; font-size: 20px; font-weight: 600; color: var(--color-text-strong);`).
  - Right (`.gantt-header-actions`): Contains **only** the `Export Excel` dropdown trigger (`.export-menu-wrap` → `.btn.btn-outline.btn-sm`, `32px` height, leading `ArrowDownload16Regular` + `"Export Excel"` + trailing `ChevronDown16Regular`) and its `.dropdown-popover.export-popover` menu (`Export Filtered View` / `Export All Projects`).
  - **Removed Elements:** No `New Project` button, no `Import Excel` button in `.gantt-header-actions`, and no `.row-quick-actions` (Edit / Delete icon buttons) on `.gantt-project-row`. Clicking `.project-title-btn` remains the sole row entry point into the Project Drawer (Edit for Admin; Read-Only for Viewer).
- **Outlined 2-Row Filter Card (`.gantt-filter-card`):** Mirrors `.prj-filter-card` (`background: var(--color-bg-surface); border: 1px solid var(--color-border-subtle); border-radius: var(--radius-md); padding: 14px 16px; display: flex; flex-direction: column; gap: 12px; flex-shrink: 0;`), suppressing `.outlined-helper { display: none; }` and `.outlined-field { margin-bottom: 0; }`:
  - **Row 1 (`.gantt-filter-row` — `display: flex; align-items: center; gap: 12px; flex-wrap: wrap;`):**
    1. Outlined **Fiscal Year** single-select (`.gantt-filter-fy`, `flex: 1 1 135px; min-width: 130px;`)
    2. Outlined **SBU** multi-select trigger (`.gantt-filter-item`, `flex: 1 1 135px; min-width: 130px;`)
    3. Outlined **Technology** multi-select trigger (`.gantt-filter-item`)
    4. Outlined **Charging Type** multi-select trigger (`.gantt-filter-item`)
    5. Outlined **Client Engagement** searchable multi-select trigger (`.gantt-filter-engagement`, `flex: 1.25 1 170px; min-width: 160px;`)
    6. Outlined **Status** multi-select trigger (`.gantt-filter-item`)
    7. Outlined **RAG Health** multi-select trigger (`.gantt-filter-item`)
    8. **Reset** button (`.btn.btn-label.btn-sm.gantt-reset-btn`, `height: 44px; margin-left: auto; flex-shrink: 0;`)
  - **Row 2 (`.gantt-controls-row` — `display: flex; align-items: center; gap: 12px; flex-wrap: wrap;`):**
    1. Outlined **Search** input (`.gantt-search-field`, `flex: 1 1 300px; min-width: 220px;`, `44px` height, leading `Search16Regular` icon, notched label `Search`, trailing clear `Dismiss16Regular` button when non-empty)
    2. Outlined **Group by** single-select (`.gantt-group-field`, `flex: 0 0 200px; min-width: 180px;`, `44px` height, notched label `Group by`, options: `None`, `SBU`, `Client Engagement`, `Technology`, `Charging Type`)
    3. **5-Segment Toggle Button Group (`D | W | M | QTR | FY`)** (`.ds-toggle-group.gantt-zoom-toggle`, `margin-left: auto; flex-shrink: 0;`)

### 4. 5-Segment Toggle Button Group (`D | W | M | QTR | FY`) & Timeline Scales
- **Component Pattern:** `components/buttons.md` — **Toggle Buttons (Segmented Button Groups)** using **Rounded / Square (`4px`)** shape to match all buttons across PMO Platform.
- **Toolbar Height Alignment:** Set `.gantt-zoom-toggle` height to `44px` so it aligns seamlessly top-to-bottom with the adjacent `44px` `Style — Outlined` Search and Group By fields in Row 2 (consistent with `.prj-reset-btn` and `.res-reset-btn` toolbar `44px` height overrides).
- **Geometry & Seam Rules:**
  - Container: `display: inline-flex; align-items: stretch; height: 44px;` *(do NOT apply `overflow: hidden` on the container so `:focus-visible` outlines are never clipped; apply outer corner radius directly to `:first-child` and `:last-child`)*.
  - Segments (`.ds-toggle-btn`): `min-width: 44px; padding: 0 14px; font-size: 14px; font-weight: 600; line-height: 20px; border: 1px solid var(--color-brand-primary); border-radius: 0;`
  - Outer Corners: `:first-child { border-radius: var(--radius-md) 0 0 var(--radius-md); }`; `:last-child { border-radius: 0 var(--radius-md) var(--radius-md) 0; }`.
  - Collapsed Interior Seams: `.ds-toggle-btn + .ds-toggle-btn { margin-left: -1px; }` produces a crisp `1px solid #5236AB` interior divider with zero double-border thickness.
- **New Timeline Scale Visuals:**
  - **`D` (Day):** Two-tier header (`56px` total, `28px` per tier). Tier 1 = `MMM YYYY` (e.g., `Oct 2025`); Tier 2 = calendar day number (`1`–`31`), fixed column width `32px` per day. Weekend day cells (Sat/Sun) may apply subtle background tint `var(--color-bg-subtle)` (`#F6F8F9`) in header Tier 2 for rapid visual scanning.
  - **`W` (Week):** Two-tier header (`56px` total, `28px` per tier). Tier 1 = `MMM YYYY` (or `FYxx Qx`); Tier 2 = week start label (e.g., `Oct 6` or `W41`), fixed column width `72px` per week.
  - **`M` (Month, Default), `QTR` (Quarter), `FY` (Fiscal Year):** Retain existing two-tier header scales and column geometry.

### 5. Gantt Resizable `Project / Lifecycle Phase` Column Divider
- **Placement:** Place the vertical drag handle (`.gantt-col-resizer`) along the **right edge of `.col-name` inside `.gantt-header-line .gantt-left-pane`** (between the `Project / Lifecycle Phase` header cell and the `Status` header cell).
  - Set `.gantt-header-line .col-name { position: relative; height: 100%; }` so `.gantt-col-resizer` anchors at `position: absolute; top: 0; bottom: 0; right: -9px; width: 10px; z-index: 42; cursor: col-resize;` (centered cleanly across the `8px` flex gap between `.col-name` and `.col-status`).
- **Fixed vs. Flexible Columns:**
  - `.col-status` (`92px`), `.col-rag` (`66px`), and `.col-pct` (`40px`) remain `flex-shrink: 0` at their exact fixed widths.
  - `.col-name` (`flex: 1; min-width: 0;`) dynamically expands or shrinks as `--left-pane-width` updates on `.gantt-container`.
- **Width Bounds & Persistence:**
  - **Default Width:** `420px` (matches `--left-pane-width` in `tokens.css`).
  - **Minimum Width:** `320px` (preserves `>= 74px` for `.col-name` alongside fixed `Status`/`RAG`/`%` + padding/gaps; prevents overlap).
  - **Maximum Width:** `min(760px, 60vw)` (computed dynamically as `Math.max(320, Math.min(760, Math.floor(window.innerWidth * 0.6)))` so at least `40%` of the viewport always remains visible for the timeline canvas).
  - **Persistence Key:** `localStorage` key `pmo_gantt_left_pane_width` storing integer pixel value. Invalid, NaN, or out-of-bounds values clamp silently into `[min, max]` (or fall back to `420px`).
  - **Visual Cue:**
    - Resting: Centered `1px` vertical grip line (`::after`, `height: 22px`, `background: var(--color-border-strong)`, `opacity: 0.7`).
    - Hover / Focus: `::after` expands to `width: 2px; height: 100%; background: var(--color-brand-primary); opacity: 1;`.
    - Active Drag: `body.gantt-resizing { cursor: col-resize !important; user-select: none !important; }` and `.gantt-col-resizer.is-dragging::after` holds `width: 2px; height: 100%; background: var(--color-brand-primary);`.

---

## Components & Tokens

| Component | Design System Ref | Fluent Icon / Tokens | Label / Content | Purpose |
|---|---|---|---|---|
| **Global App Title** | `layout/app-shell.md` | `16px` SemiBold (`600`), `--color-text-primary`, `letter-spacing: 0.03em`, `text-transform: uppercase` | `PMO PLATFORM` | Static brand identity (`CGI \| PMO PLATFORM`) across all routes |
| **Include Leavers Checkbox** | `components/form-inputs.md` | `.ds-checkbox-label.res-leavers-toggle`, `.ds-checkbox-halo` (`36px`), `18px` checkbox, `accent-color: --color-brand-primary`, `height: 44px` | `Include leavers?` | Toggle trailing-`[X]` leaver inclusion in `#/resources` |
| **Gantt Page Title** | `foundations/typography.md` | `20px` SemiBold (`600`), `--color-text-strong` | `Gantt Chart` | Page heading matching `.prj-page-title` & `.res-page-title` |
| **Export Excel Dropdown** | `components/buttons.md` | `.btn.btn-outline.btn-sm` (`32px`), `ArrowDownload16Regular` + `ChevronDown16Regular`, `--color-brand-primary` | `Export Excel` | Sole header action on `#/gantt` (Admin & Viewer) |
| **Outlined Filter Triggers (Row 1)** | `components/form-inputs.md` | `.outlined-field` + `.outlined-box` (`44px`), `--color-border-input` / `--color-brand-primary`, `ChevronDown16Regular` | `Fiscal Year`, `SBU`, `Technology`, `Charging Type`, `Client Engagement`, `Status`, `RAG Health` | Uniform outlined filtering matching `#/projects` |
| **Outlined Search Input (Row 2)** | `components/form-inputs.md` | `.outlined-field` (`44px`), leading `Search16Regular`, trailing `Dismiss16Regular` | `Search` | Filter Gantt projects/phases by text |
| **Outlined Group By Select (Row 2)** | `components/form-inputs.md` | `.outlined-field` (`44px`), trailing `ChevronDown16Regular` | `Group by` (`None`, `SBU`, `Client Engagement`, `Technology`, `Charging Type`) | Group timeline rows by dimension |
| **Reset Button (Row 1)** | `components/buttons.md` | `.btn.btn-label.btn-sm.gantt-reset-btn` (`height: 44px`), `ArrowReset16Regular` | `Reset` | Clear active filters/search |
| **Zoom Toggle Button Group (Row 2)** | `components/buttons.md` | `.ds-toggle-group.gantt-zoom-toggle` (`44px`), `--radius-md` outer, `0` inner, `1px solid --color-brand-primary`, `#FFFFFF`/`#5236AB` unselected, `#F2F1F9` hover, `#5236AB`/`#FFFFFF` selected | `D` \| `W` \| `M` \| `QTR` \| `FY` | Switch timeline zoom granularity (default `M`) |
| **Column Resize Divider** | Custom (`gantt.css`) | `.gantt-col-resizer` (`10px` hit target), `cursor: col-resize`, `1px --color-border-strong` rest, `2px --color-brand-primary` hover/active | Tooltip: `Drag to resize column. Double-click to reset width.` | Resize & persist `Project / Lifecycle Phase` column width |
| **Empty Workspace CTA** | `components/buttons.md` | `.btn.btn-primary.btn-reg` (`48px`), `--color-brand-primary` | `Go to Projects` | Navigate to `#/projects` when 0 projects exist |

---

## Accessibility (WCAG)
- **Resources Leaver Checkbox:** Native `<input type="checkbox" id="res-include-leavers">` inside `<label>`, toggleable via `Space`, visible `:focus-visible`.
- **Toggle Button Group:** `role="group" aria-label="Timeline zoom period"`, native `<button type="button">` segments with `aria-pressed="true|false"` and full `aria-label` + `title` (`Day`, `Week`, `Month`, `Quarter`, `Fiscal Year`).
- **Column Resize Divider:** `role="separator" aria-orientation="vertical" tabindex="0"` supporting `ArrowLeft`/`ArrowRight` (`±16px`, `Shift+Arrow` `±48px`), `Home`/`End`, and `Enter`/`0` to reset to `420px`.

## Responsive Behavior
- **Desktop (`>= 992px`):** Resources leaver checkbox inline left of `Reset`; Gantt Row 1 & Row 2 aligned; resizer `[320px, min(760px, 60vw)]`.
- **Tablet (`768px – 991px`):** Gantt Row 1 filters `calc(33.333% - 8px)`; resizer clamped `[240px, min(520px, 55vw)]`.
- **Mobile (`< 576px`):** Resources `.res-filter-actions` full-width `space-between`; Gantt fields stack `100%`; `.gantt-zoom-toggle` full-width with `flex: 1` segments; resizer hidden (`display: none`).

## Open Questions / Conflicts
None.


---

## Revision 2 Addendum — Gantt Outer Workspace Spacing Parity (`FR-7`, `AC-8`)

### Pixel-Exact Alignment Math (`.main-viewport` + `.gantt-workspace`)
- **Top Inset:** `16px + 4px = 20px` (0px delta vs `.prj-workspace` & `.res-workspace`)
- **Left Inset:** `24px + 4px = 28px` (0px delta)
- **Right Inset:** `margin-right: -24px; width: calc(100% + 24px); overflow-y: auto; scrollbar-gutter: stable; padding-right: 12px;` = `12px + S` (0px delta across Windows/macOS/DPI, with zero outer scrollbar on desktop/tablet because `.gantt-container` has `flex: 1; min-height: 0; overflow: hidden;`)
- **Section Vertical Gap:** `16px` (0px delta)
- **Mobile (`<= 575px`):** `margin-right: -16px; width: calc(100% + 16px); padding: 4px 16px 0 4px;` and `.gantt-container { min-height: 320px; }`.


---

## Revision 3 Addendum — Resources Persistent Reset Button Parity (`FR-8`, `AC-9`)

- **Placement (`static/js/modules/resources/view.js`):** Always render `<button type="button" id="res-reset-filters" class="btn btn-label btn-sm res-reset-btn" ${hasActiveFilters ? '' : 'disabled'}>${Icons.reset()} Reset</button>` inside `.res-filter-actions` immediately right of `.res-leavers-toggle` (`gap: 12px`), removing conditional DOM omission so `"Include leavers?"` never shifts horizontally.
- **CSS (`static/styles/modules/resources.css`):** Keep `.res-reset-btn { height: 44px; flex-shrink: 0; }`.
- **States:** Native `disabled` at default filter state; enabled as soon as any filter (including `search` input, `includeLeavers`, or `epicLink`) is active.
