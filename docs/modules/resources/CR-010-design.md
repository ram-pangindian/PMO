# UI/UX Design Spec: CR-010 (Revision 2) - Balanced Right-Edge Scrollbar Gutter on Resources Workspace

## Metadata
- **Source CR:** `docs/change-requests/CR-010.md` *(Revision 2)*
- **Source Plan:** `docs/modules/resources/CR-010-plan.md` *(Revision 2)*
- **Date:** `2026-12-24`
- **Scope Type:** `Minor Modification`
- **Status:** `Ready for Feasibility Check`

## Exact CSS Specification (`static/styles/modules/resources.css`)
```css
/* Desktop & Tablet (> 575px) */
.res-workspace {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  scrollbar-gutter: stable;
  margin-right: -24px;
  padding: 4px 12px 32px 4px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: calc(100% + 24px);
}
```
```css
/* Inside existing @media (max-width: 575px) block */
@media (max-width: 575px) {
  .res-workspace {
    margin-right: -16px;
    width: calc(100% + 16px);
    padding-right: 16px;
  }
}
```

## Spacing & Symmetry Math
- **Desktop/Tablet:** Left = `24px + 4px = 28px`; Right = `12px + 15–17px = 27–29px` (1:1 visual symmetry on classic scrollbars, scrollbar flush on right viewport edge with `12px` card clearance).
- **Mobile (`<= 575px`):** Matches `.main-viewport` `16px` horizontal padding with `0px` clipping and `0px` horizontal overflow.
- **Preservation:** `.main-viewport` in `shell.css` and all other CSS/HTML/JS remain untouched.
