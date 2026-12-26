# UI/UX Review: CR-014 - Global Header CGI SVG Logo, Gantt Active Project Focus Chip & Projects "Charging Type" Label Parity

## Metadata
- **Source Design Spec:** `docs/modules/projects/CR-014-design.md`
- **Date:** `2026-12-25`
- **Review Cycle:** `1`
- **Overall Verdict:** `PASS`

## Review Checklist
| Category | Status | Summary |
|---|---|---|
| Branding & Tokens | `PASS` | Official `CGI_logo_color_rgb.svg` rendered at `48px` (`24px` optical lettering height) with clear-space compensation (`margin: 0 -11px` inside `36px` `.brand-mark`), obsolete `.brand-pmo` removed, `?v=19` cache-busting applied across all CSS/JS assets, and exact `#2B2B2B` / `#FFFFFF` / `--color-brand-primary` tokens applied to the Gantt focus chip. |
| Accessibility (WCAG) | `PASS` | `.brand-mark` is a native `<a href="#/projects" aria-label="CGI PMO Platform — Home">` with decorative `<img>` (`alt="" aria-hidden="true"`) and `2px solid var(--color-brand-primary)` `:focus-visible`. `#gantt-focus-chip` has `role="region" aria-label="Active project filter"`, descriptive `aria-label="Remove project filter: <Code> — <Name>"`, full `title` tooltip, `Enter`/`Space`/`Backspace`/`Delete` dismissal, and programmatic focus return to `#search-input`. |
| Responsive Behavior | `PASS` | Mobile (`<= 575px`) rules match spec: `.header-left { gap: 12px }`, `.brand-mark { height: 32px }`, `.brand-logo { height: 42px; margin: 0 -10px }`, `.gantt-active-chips-row { margin-top: -4px }`, and `.gantt-focus-chip-label { max-width: calc(100vw - 110px) }` (`420px` desktop/tablet). |
| Design System Consistency | `PASS` | Projects `chargingType` filter label updated to `"Charging Type"` matching `#/gantt` floating label and `aria-label`. Gantt active focus chip row mirrors `#/resources`'s `.res-active-chips-row` + `.ds-filter-chip.is-selected` pattern with zero CSS cascade conflicts. |
| UX & States | `PASS` | Focus chip row sits directly between `.gantt-filter-card` and `.gantt-container` (`flex-shrink: 0`), hides cleanly via `.hidden` when inactive, auto-clears on filter/search/reset changes, and falls back gracefully with a warning toast and no orphaned chip on invalid `?focus=<id>`. |

## Findings

### UI-001: Trailing Dismiss Icon Size Inside `#gantt-focus-chip`
- **Severity:** `Non-Blocking`
- **Category:** `Consistency`
- **Location:** `static/styles/modules/gantt.css` (`.gantt-focus-chip-close`)
- **Expected (per Spec):** `Roles/UIUX/components/chips.md` and `#/resources` (`.ds-filter-chip-close svg`) size the trailing `×` icon to `12px × 12px`.
- **Observed:** `.gantt-focus-chip-close` does not constrain its inner SVG size, so `Icons.dismiss()` renders at its default `16px × 16px` inside the `32px` chip. Visual alignment and contrast remain clean, with no layout breakage.
- **Actionable Fix:** Optionally add `.gantt-focus-chip-close { width: 12px; height: 12px; justify-content: center; }` and `.gantt-focus-chip-close svg { width: 12px; height: 12px; }` in `static/styles/modules/gantt.css` during a future polish pass (or reuse `.ds-filter-chip-close` class).

## Handoff Decision
- **PASS → Planner / QA Agent:** UI implementation approved; ready for QA Verification.
