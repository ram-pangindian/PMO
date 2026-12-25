# UI/UX Design Spec: CR-009 - Utilization by Person Dual-Value Capacity Column

## Metadata
- **Source CR:** `docs/change-requests/CR-009.md` (`Status: Approved`, `UI/UX Impact: Yes`)
- **Source Plan:** `docs/modules/resources/CR-009-plan.md`
- **Date:** `2026-12-24`
- **Scope Type:** `Minor Modification`
- **Status:** `Ready for Feasibility Check`
- **Docs Loaded:** `[Roles/UIUX/foundations/colors.md, Roles/UIUX/foundations/typography.md, Roles/UIUX/components/data-tables.md, static/styles/tokens.css, static/styles/modules/resources.css, static/js/modules/resources/view.js]`

## Purpose & AC Traceability
- **Purpose:** Update the **Capacity** column in the Resources module's **Utilization by Person** table (`#/resources`) to display dynamic logged-day capacity alongside period capacity (`{loggedCapacityHours}h / {capacityHours}h`), with a clear weekday-entry tooltip, subtle partial-week visual cue, full keyboard/screen-reader accessibility, and meaningful sorting by `loggedCapacityHours`.
- **Covers ACs:** `[AC-2, AC-3, AC-4]`

## Layout & Hierarchy
- **Preservation Hard Rules (Zero Regression):**
  - **DO NOT** modify `.res-table tbody td`, `.res-table thead th.num`, `.res-table tbody td.num`, or `.res-person-name`.
- **Changed Region (Column 5 — `Capacity`):**
  - Single-line, right-aligned dual-value inline display inside `<td class="num">`:
    `[optional 6px partial-week dot] {loggedCapacityHours}h / {capacityHours}h`
  - Examples: `32h / 40h`, `40h / 40h`, `48h / 40h`, `0h / 0h`, `8h / 0h`.
  - Remove `.res-muted-cell` from the `<td>` element so `.res-cap-logged` inherits the `14px` table body scale while `.res-cap-sep` and `.res-cap-period` step down to `12px` muted.

## Exact State Classification Logic
```text
isZero    = (loggedCapacityHours === 0 && capacityHours === 0)
isPartial = (capacityHours > 0 && loggedCapacityHours < capacityHours)
isAbove   = (loggedCapacityHours > capacityHours)
```

## Exact CSS Addition (`static/styles/modules/resources.css` — Scoped, Non-Destructive)
```css
/* CR-009: Dual-Value Capacity Cell (Utilization by Person) */
.res-cap-cell {
  display: inline-flex;
  align-items: baseline;
  justify-content: flex-end;
  gap: 3px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  cursor: help;
  border-bottom: 1px dotted transparent;
  transition: border-color 0.15s ease;
}

.res-cap-cell:hover {
  border-bottom-color: var(--color-border-strong);
}

.res-cap-cell:focus-visible {
  outline: 2px solid var(--color-brand-primary);
  outline-offset: 2px;
  border-radius: var(--radius-sm);
  border-bottom-color: var(--color-brand-primary);
}

.res-cap-dot {
  width: 6px;
  height: 6px;
  border-radius: var(--radius-pill);
  background: var(--color-warning);
  align-self: center;
  flex-shrink: 0;
  margin-right: 2px;
}

.res-cap-logged {
  font-size: 14px;
  font-weight: 400;
  color: var(--color-text-primary);
}

.res-cap-cell.is-partial .res-cap-logged {
  font-weight: 600;
  color: var(--color-text-primary);
}

.res-cap-cell.is-above .res-cap-logged {
  font-weight: 600;
  color: var(--color-brand-primary);
}

.res-cap-cell.is-zero .res-cap-logged {
  color: var(--color-text-muted);
}

.res-cap-sep,
.res-cap-period {
  font-size: 12px;
  font-weight: 400;
  color: var(--color-text-muted);
}
```

## Accessibility (WCAG)
- **Tooltip Copy (Exact Singular/Plural Rule):** `"{loggedDays} of {periodWeekdays} {periodWeekdays === 1 ? 'weekday' : 'weekdays'} with entries"`
- **ARIA:** `.res-cap-cell` has `tabindex="0"`, `title="{tooltipText}"`, and `aria-label="Logged capacity {loggedCapacityHours} hours of {capacityHours} hours period capacity ({tooltipText})"`. `.res-cap-dot` and `.res-cap-sep` carry `aria-hidden="true"`.
- **Header Sort:** `th` uses `aria-sort="${this._ariaSort('loggedCapacityHours')}"` and `<button type="button" class="res-sort-btn" data-sort="loggedCapacityHours" title="Sort by logged-day capacity">`.
- **Contrast (WCAG AA/AAA):** `#333333` (`12.63:1`), `#5C5C5C` (`6.76:1`), `#5236AB` (`7.99:1`) on `#FFFFFF`.
