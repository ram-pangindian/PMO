# Implementation Plan: CR-010 (Rev 2) - Eliminate Horizontal Layout Shift & Balance Right-Edge Scrollbar Spacing in Resources

## Metadata
- **Source CR:** `docs/change-requests/CR-010.md` *(Revision 2)*
- **Date:** `2026-12-24`
- **Plan Status:** `Ready`
- **UI/UX Impact:** `Yes`

## Summary & Scope Boundaries
- **Objective:** Eliminate horizontal layout shift on `#/resources` across tab and filter transitions **and** restore full, symmetric content width by bleeding `.res-workspace` into `.main-viewport`'s right padding (desktop/tablet `24px`, mobile `<= 575px` `16px`) per `CR-010-design.md` Rev 2, bumping static assets from `?v=11` → `?v=12` in `static/index.html`, updating `docs/modules/resources/requirements.md`, and verifying with `pytest` + live `?v=12` smoke checks.
- **Out of Scope:** Modifying `.main-viewport` in `shell.css` or any other module (Projects/Gantt), sticky-header/table-only vertical scroll redesigns, or custom OS scrollbar styling.

## Task Breakdown
- **T-01:** Author Rev 2 UI/UX Design Spec (`docs/modules/resources/CR-010-design.md`).
- **T-02:** Apply Rev 2 `.res-workspace` bleed/padding (`static/styles/modules/resources.css`) & bump `?v=11` → `?v=12` (`static/index.html`).
- **T-03:** Update Rule 7 in `docs/modules/resources/requirements.md`.
- **T-04:** Run full `pytest` suite & live `?v=12` smoke checks.
- **T-05:** Post-Build UI/UX Review, Planner Code Review & QA Verification.
