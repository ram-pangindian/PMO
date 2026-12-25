# UI/UX Review: CR-013 - Resources Leaver Filtering, Gantt Outlined Layout & Zoom/Resize Enhancements, and Static Global Header Title

## Metadata
- **Source Design Spec:** `docs/modules/gantt/CR-013-design.md`
- **Date:** `2026-12-25`
- **Review Cycle:** `1`
- **Overall Verdict:** `PASS`

## Review Checklist
| Category | Status | Summary |
|---|---|---|
| Branding & Tokens | `PASS` | Static `CGI \| PMO PLATFORM` header (`index.html`, `shell.css`, `?v=16`); exact `--color-brand-primary` (`#5236AB`), `--color-brand-primary-soft` (`#F2F1F9`), `--radius-md` (`4px`), and Fluent UI icons across Resources and Gantt. |
| Accessibility (WCAG) | `PASS` | Native `<input type="checkbox">` inside `<label for="res-include-leavers">`; Toggle Button Group uses `role="group"`, `aria-label="Timeline zoom period"`, `aria-pressed`, and full `title`/`aria-label` names (`Day`, `Week`, `Month`, `Quarter`, `Fiscal Year`) with unclipped `:focus-visible`; `#gantt-col-resizer` uses `role="separator"`, `aria-orientation="vertical"`, `aria-valuemin/max/now`, `tabindex="0"`, and full keyboard resize/reset (`ArrowLeft/Right`, `Shift+Arrow`, `Home/End`, `Enter/0`). |
| Responsive Behavior | `PASS` | Desktop (`>= 992px`), Tablet (`768px–991px`), and Mobile (`< 576px`) breakpoints match spec: `.res-filter-actions` wraps cleanly and spans `space-between` on mobile; Gantt Row 1/Row 2 outlined controls stack cleanly; `.gantt-zoom-toggle` spans `100%` with `flex: 1` segments on mobile; `.gantt-col-resizer` clamps `[240px, min(520px, 55vw)]` on tablet and hides on mobile (`<= 575px`) with inline `--left-pane-width` cleared. |
| Design System Consistency | `PASS` | `.gantt-header` and `.gantt-filter-card` mirror `.prj-header` / `.prj-filter-card` (`44px` `Style — Outlined` controls); 5-segment Toggle Button Group (`D \| W \| M \| QTR \| FY`) conforms to `Roles/UIUX/components/buttons.md` (`4px` outer corners, `0` interior seams collapsed via `margin-left: -1px`, `44px` toolbar alignment, all interactive states implemented); `.res-leavers-toggle` reuses `.ds-checkbox-label` + `.ds-checkbox-halo`. |
| UX & States | `PASS` | `M` active by default on `#/gantt`; `D`/`W` auto-scroll to Today when in range; `New Project`, `Import Excel`, and hover Edit/Delete row icons removed; clicking project title preserves Project Drawer (Admin Edit / Viewer Read-Only); Empty Workspace state renders single `Go to Projects` `.btn-primary.btn-reg` CTA; Resources filter bar remains visible on all-leaver filter slices (`totalStoredRows > 0`) and Reset clears `includeLeavers` back to `false`. |

## Findings

### UI-001: Residual Unused CSS Selectors from Legacy Gantt Toolbar
- **Severity:** `Non-Blocking`
- **Category:** `Consistency`
- **Location:** `static/styles/modules/gantt.css` (`.gantt-project-row.is-cancelled .row-quick-actions`) and `static/styles/shell.css` (`.zoom-segmented`, `.zoom-btn`)
- **Expected (per Spec):** Legacy hover quick-action and old zoom segmented styles are superseded by CR-013.
- **Observed:** Orphaned CSS rules remain in the stylesheets (no visual impact since the DOM elements were removed).
- **Actionable Fix:** Optionally prune `.gantt-project-row.is-cancelled .row-quick-actions` and unused `.zoom-segmented` / `.zoom-btn` selectors in a future cleanup pass.

### UI-002: Optional Hover Tooltip on "Include leavers?" Checkbox
- **Severity:** `Non-Blocking`
- **Category:** `UX`
- **Location:** `static/js/modules/resources/view.js` (`.res-leavers-toggle`)
- **Expected (per Spec):** Label clearly displays `Include leavers?`; optional `title` tooltip clarifies trailing `[X]` detection.
- **Observed:** Label renders cleanly at `44px` height beside `Reset`, without a `title` attribute.
- **Actionable Fix:** Optionally add `title="Include departed resources tagged with trailing [X] in their name"` on `<label class="ds-checkbox-label res-leavers-toggle">` in a future polish pass.

## Handoff Decision
- **Verdict: `PASS` → Planner / QA Agent:** UI implementation conforms to `CR-013-design.md`, `Roles/UIUX/components/buttons.md`, and `CR-013.md` with zero blocking defects. Approved to proceed to **QA Verification**.


---

## Revision 2 Review Addendum — Gantt Outer Workspace Spacing Parity (`T-09`, `FR-7`, `AC-8`)

### Metadata
- **Source Design Spec:** `docs/modules/gantt/CR-013-design.md` *(Revision 2 Addendum)*
- **Date:** `2026-12-25`
- **Review Cycle:** `1`
- **Overall Verdict:** `PASS`

### Verification Checklist
| Category | Status | Summary |
|---|---|---|
| Layout & Pixel Parity (`AC-8`) | `PASS` | `<div class="gantt-workspace" id="gantt-workspace">` wraps `.gantt-header`, `.gantt-filter-card`, and `.gantt-container` in `static/js/modules/gantt/view.js`. `.gantt-workspace` matches `.prj-workspace` & `.res-workspace` identically on top (`20px`), left (`28px`), right (`12px + scrollbar-gutter`), and vertical gap (`16px`). |
| Viewport-Locked Scroll | `PASS` | `.gantt-workspace` uses `overflow-y: auto; overflow-x: hidden; scrollbar-gutter: stable; padding-bottom: 0;`, while `.gantt-container` remains `flex: 1; min-height: 0; overflow: hidden;` with scrolling inside `.gantt-scroll-wrapper` (no double vertical scrollbar on desktop/tablet). |
| Responsive Behavior | `PASS` | `@media (max-width: 575px)` sets `.gantt-workspace` mobile right-edge bleed (`-16px`, `calc(100% + 16px)`, `4px 16px 0 4px`) and `.gantt-container { min-height: 320px; }`. |
| Cache-Busting | `PASS` | All stylesheets and `app.js` updated to `?v=17`. |

### Findings
None.

### Handoff Decision
- **Verdict: `PASS` → QA Agent:** Approved for Revision 2 QA Verification.


---

## Revision 3 Review Addendum — Resources Persistent Reset Button Parity (`T-10`, `FR-8`, `AC-9`)

### Metadata
- **Source Design Spec:** `docs/modules/gantt/CR-013-design.md` *(Revision 3 Addendum)*
- **Date:** `2026-12-25`
- **Review Cycle:** `1`
- **Overall Verdict:** `PASS`

### Verification Checklist
| Category | Status | Summary |
|---|---|---|
| Persistent Placement & Zero Shift (`AC-9`) | `PASS` | `#res-reset-filters` is unconditionally rendered inside `.res-filter-actions` immediately right of `.res-leavers-toggle` (`gap: 12px`), eliminating horizontal shift on `"Include leavers?"` when filters toggle. |
| Disabled / Enabled Parity | `PASS` | `_hasActiveFilters()` evaluates all filter dimensions (`fiscalYear`, `startDate`, `endDate`, `projectKey`, `issueType`, `search.trim()`, `epicLink`, `includeLeavers`); native `disabled` applies at defaults and enables immediately on any filter change. |
| Tokens & Responsive | `PASS` | `.res-reset-btn` sets `height: 44px; flex-shrink: 0;` matching `.prj-reset-btn` and `.gantt-reset-btn`; `?v=18` applied across `static/index.html`. |

### Findings
None.

### Handoff Decision
- **Verdict: `PASS` → QA Agent:** Approved for Revision 3 QA Verification.
