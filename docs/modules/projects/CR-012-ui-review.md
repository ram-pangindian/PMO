# UI/UX Review: CR-012 — Cancelled Project Locking & Reopen, Status History, Remarks Controls & Projects Outlined Layout

## Metadata
- **Source Design Spec:** `docs/modules/projects/CR-012-design.md`
- **Date:** `2026-12-24`
- **Review Cycle:** `1`
- **Overall Verdict:** `PASS`

## Review Checklist
| Category | Status | Summary |
|---|---|---|
| Branding & Tokens | `PASS` | Uses approved `tokens.css` variables exclusively (`--color-bg-legend`, `--color-border-strong`, `--color-text-muted`, `--color-text-disabled`, `--color-brand-primary`, `--color-warning-dark`, `--color-error`) and Fluent-style inline SVG icons; zero unapproved hex values or font changes. All CSS/JS assets cache-busted at `?v=14` in `static/index.html`. |
| Accessibility (WCAG) | `PASS` | Drawer tabs implement `role="tablist"`, `role="tab"`, `role="tabpanel"`, `aria-selected`, `aria-controls`, and `ArrowLeft`/`ArrowRight`/`Home`/`End` keyboard navigation. Multi-select outlined triggers use native `<button>` with `aria-haspopup="listbox"`, `aria-expanded`, and `Escape` focus return. Cancelled cards/rows avoid opacity-dimming text below 4.5:1 (`#5C5C5C` on `#F9FAFB` = 6.3:1). Status History includes `<span class="sr-only">changed to</span>`. Remarks links `aria-describedby` and `role="alert"`. |
| Responsive Behavior | `PASS` | Breakpoints in `projects.css` match spec across Desktop (`>= 992px`), Tablet (`<= 991px`, 3-column filter flow, side-by-side search/sort), and Mobile (`<= 575px`, stacked header/filters/search/sort, full-width Reset, scrollable `.drawer-tab-bar`). |
| Design System Consistency | `PASS` | `#/projects` header (`.prj-header`), 44px `Style — Outlined` filter card (`.prj-filter-card`), and drawer tab bar (`.drawer-tab-bar`) match `#/resources` (`resources.css`) and `Roles/UIUX/components/form-inputs.md`. `#/gantt` toolbar (`static/js/modules/gantt/view.js`) verified completely untouched. |
| UX & States | `PASS` | Cancelled muting covers both `#/projects` cards and `#/gantt` project + expanded phase rows while keeping card click, "Jump to Gantt", and Admin Delete active. Cancelled Edit drawer locks all fields/date-range triggers/phase/milestone actions, keeps Remarks scrollable (`readonly`), shows Lock Banner, swaps `Save Changes` → `Reopen Project` with `440px` confirmation dialog, and reconciles live role switching (`reconcileOpenDrawerRole`). Status History handles loading skeletons, empty, and error+Retry states. |

## Findings

### UI-001: Cancelled Lock Banner Warning Icon Color Polish
- **Severity:** `Non-Blocking`
- **Category:** `Branding`
- **Location:** `static/js/modules/projects/modals.js` (`renderCancelledLockBanner`) / `static/styles/modules/projects.css` (`.prj-cancelled-lock-banner`)
- **Expected (per Spec):** Leading `Icons.warning()` inside `.prj-cancelled-lock-banner` tinted with `var(--color-warning-dark)` (`#AB741A`) to reinforce the `4px` `--color-warning` left accent bar.
- **Observed:** `.prj-cancelled-lock-banner .ds-alert-icon` has no explicit color rule, so `Icons.warning()` inherits `var(--color-text-primary)` (`#333333`) from `.ds-alert`.
- **Actionable Fix:** Optional minor CSS polish in a future pass: add `.prj-cancelled-lock-banner .ds-alert-icon { color: var(--color-warning-dark); flex-shrink: 0; display: inline-flex; }`.

## Handoff Decision
- **`PASS` → Planner / QA Agent:** UI implementation for CR-012 complies with `docs/modules/projects/CR-012-design.md`, `docs/change-requests/CR-012.md`, and `Roles/UIUX/` with zero blocking defects. Approved to proceed to **QA Verification**.
