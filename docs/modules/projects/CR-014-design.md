# UI/UX Design Spec: CR-014 - Global Header CGI SVG Logo, Gantt Active Project Focus Chip & Projects "Charging Type" Label Parity

## Metadata
- **Source CR:** `docs/change-requests/CR-014.md`
- **Source Plan:** `docs/modules/projects/CR-014-plan.md` *(Tasks: `T-01`, `T-04`, `T-05`, `T-06`)*
- **Date:** `2026-12-25`
- **Scope Type:** `Minor Modification`
- **Status:** `Approved`
- **Docs Loaded:** `Roles/UIUX/README.md`, `Roles/UIUX/foundations/colors.md`, `Roles/UIUX/foundations/spacing.md`, `Roles/UIUX/layout/app-shell.md`, `Roles/UIUX/components/chips.md`

## Purpose & AC Traceability
- **Purpose:** Replace the global header `"CGI"` text mark with the official clickable `CGI_logo_color_rgb.svg` home link, align the Projects `"Charging Type"` floating filter label with `#/gantt`, and introduce a removable single-project active filter chip row above the Gantt timeline when arriving via **"Jump to Gantt"**.
- **Covers ACs:** `AC-1`, `AC-2`, `AC-4`, `AC-5`, `AC-6`

---

## Layout & Hierarchy

### 1. Global Header Brand Link (`static/index.html`, `static/styles/shell.css`)
- Replace `<div class="brand-mark" aria-label="PMO"><span class="brand-pmo">CGI</span></div>` with `<a href="#/projects" class="brand-mark" aria-label="CGI PMO Platform — Home"><img src="/static/assets/CGI_logo_color_rgb.svg" alt="" class="brand-logo" aria-hidden="true" /></a>`.
- **SVG Clear-Space Compensation:** `CGI_logo_color_rgb.svg` has `viewBox="0 0 440.06 279.53"` where visible CGI lettering occupies ~50% of height (`y: 70–210`) and ~68% of width (`x: 71.1–370.1`).
  - `.brand-mark`: `display: inline-flex; align-items: center; height: 36px; padding: 0 4px; margin: 0 -4px; overflow: hidden; border-radius: var(--radius-sm); text-decoration: none; flex-shrink: 0; transition: background-color 0.15s ease;`
  - `.brand-mark:hover`: `background: var(--color-brand-primary-soft);`
  - `.brand-mark:active`: `background: var(--color-brand-primary-100);`
  - `.brand-mark:focus-visible`: `outline: 2px solid var(--color-brand-primary); outline-offset: 2px;`
  - `.brand-logo`: `height: 48px; width: auto; display: block; flex-shrink: 0; margin: 0 -11px; pointer-events: none; user-select: none;` (`24px` visible optical height matching `.header-divider`).
  - Mobile (`< 576px`): `.brand-mark { height: 32px; }`, `.brand-logo { height: 42px; margin: 0 -10px; }`.

### 2. Gantt Active Project Focus Chip Row (`static/js/modules/gantt/view.js`, `static/styles/modules/gantt.css`)
- Direct child of `.gantt-workspace` immediately between `<section class="gantt-filter-card">` and `<section class="gantt-container">`, with `flex-shrink: 0`.
- `.gantt-active-chips-row`: `display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: -8px; padding: 0 2px; flex-shrink: 0;` (`margin-top: -4px;` on mobile `< 576px`). Hidden via `.hidden` when no focus overlay is active.
- `.gantt-active-chips-label`: `font-size: 13px; font-weight: 600; color: var(--color-text-primary); white-space: nowrap;` (`Active filter:`).
- Chip (`#gantt-focus-chip`, `.ds-filter-chip.is-selected.gantt-focus-chip`): `height: 32px; padding: 4px 12px; gap: 6px; border: none; border-radius: var(--radius-pill); background: #2B2B2B; color: #FFFFFF; font-size: 13px; font-weight: 600; cursor: pointer; max-width: 100%;` (hover: `var(--color-text-strong)`, active: `#151515`, focus-visible: `2px solid var(--color-brand-primary)`).
- `.gantt-focus-chip-label`: `overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 420px;` (mobile `< 576px`: `max-width: calc(100vw - 110px);`), with full `title="Project: <Code> — <Name>"` and `aria-label="Remove project filter: <Code> — <Name>"`.
- Keyboard dismissal: `Enter`, `Space`, `Backspace`, or `Delete` dismisses the chip and moves focus to `#search-input`.

### 3. Projects `"Charging Type"` Label Fix (`static/js/modules/projects/view.js`)
- Update `MULTI_FILTER_META().chargingType.label` from `'Charging'` to `'Charging Type'`.
