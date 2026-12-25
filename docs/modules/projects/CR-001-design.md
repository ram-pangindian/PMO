# UI/UX Design Spec: CR-001 - Web-Based PMO Project Gantt Chart Tracker

## Metadata
- **Source CR:** `Change Requests/CR-001.md`
- **Source Plan:** `plans/CR-001-plan.md` *(Tasks: `T-01`, informing `T-07`, `T-08`, `T-09`, `T-10`)*
- **Date:** `2026-12-22`
- **Scope Type:** `New Screen`
- **Status:** `Ready for Feasibility Check`
- **Docs Loaded:** `foundations/colors.md`, `foundations/typography.md`, `foundations/spacing.md`, `layout/app-shell.md`, `layout/responsive-grid.md`, `components/buttons.md`, `components/data-tables.md`, `components/search.md`, `components/modal-upload.md`, `components/data-visualization.md`

---

## Purpose & AC Traceability
- **Purpose:** Provide PMO Admin / Project Manager and Viewer / Executive users with a centralized, October 1 – September 30 Fiscal Year-aligned Gantt chart workspace to visualize, filter, group, manage (CRUD), bulk-import (`.xlsx`), and export (`.xlsx`) PMO projects, technology-driven lifecycle phases, and milestones.
- **Covers ACs:** `AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-13`

---

## Layout & Hierarchy

### 1. App Shell (`layout/app-shell.md`)
- **Container / Shell:** Viewport-locked CSS Grid (`height: 100vh; width: 100vw; overflow: hidden;`) with a fixed `64px` **Global Header**, a `64px` **Navigation Rail** on Desktop (`>= 992px`) to maximize horizontal timeline width, and a single `#F6F7F7` **Main Content Viewport**.
- **Global Header (`64px` height, `#FFFFFF` bg, `1px solid #EFEFEF` bottom border, `padding: 0 24px`, `z-index: 100`):**
  - **Left Zone:** Mobile/Tablet menu toggle (`< 992px` only) → Brand Logo (`PMO`, `24px` height, `#E31937` / `#5236AB`) → `1px solid #C0C0C0` vertical divider (`24px` height) → Application Name (`PMO GANTT TRACKER`, `16px` SemiBold `600`, `#333333`).
  - **Right Zone (`gap: 16px`):**
    - **Role Switcher Control:** Compact segmented pill or labeled select (`height: 32px`, `border: 1px solid #C0C0C0`, `border-radius: 4px`, `#FFFFFF` bg) toggling between `PMO Admin / Project Manager` (`admin`) and `Viewer / Executive` (`viewer`), injecting `X-PMO-Role` on all API requests. Displays an active role icon (`ShieldKeyhole16Regular` for Admin, `Eye16Regular` for Viewer) and a subtle `Read-Only` Subtle Label (`Info` variant) when in Viewer mode.
    - **User Profile Avatar:** `32px × 32px` circle (`border-radius: 9999px`, `#5236AB` bg, `#FFFFFF` `14px` SemiBold initials: `PM` for Admin, `VE` for Viewer).
- **Navigation Rail (`64px` width on Desktop, `#FFFFFF` bg, `1px solid #EFEFEF` right border, `z-index: 90`):**
  - Single active module item for CR-001: **Gantt Tracker** (`GanttChart20Regular`, `48px` row height, `3px` left vertical brand gradient accent `linear-gradient(180deg, #E31937 0%, #5236AB 100%)`, `#5236AB` icon, `aria-current="page"`, hover/focus tooltip `"Project Gantt Tracker"`).
- **Main Content Viewport (`grid-area: main`, `#F6F7F7` bg, `padding: 16px 24px`, `display: flex; flex-direction: column; gap: 12px; overflow: hidden;`):**
  - Structured vertically into two regions so the Gantt timeline fills all remaining viewport height:
    1. **Workspace Toolbar Card** (`flex-shrink: 0`, `#FFFFFF` bg, `1px solid #EFEFEF`, `border-radius: 4px`, `padding: 12px 16px`).
    2. **Interactive Gantt Timeline Container** (`flex: 1; min-height: 0;`, `#FFFFFF` bg, `1px solid #EFEFEF`, `border-radius: 4px`, `display: flex; flex-direction: column; overflow: hidden;`).

### 2. Gantt Workspace Toolbar (2-Row Compact Layout)
- **Row 1 — Search & Primary Actions (`display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;`):**
  - **Left:** Standard Search Bar (`components/search.md`, `No filter` variant, `height: 40px`, `width: 360px`, `max-width: 100%`, placeholder: `Search code, name, engagement, or owner...`).
  - **Right (`display: flex; align-items: center; gap: 8px;` — all buttons `Small` `32px`, `Rounded` `4px`):**
    - `Export Excel` (`Outline` button with leading `ArrowDownload16Regular` + trailing `ChevronDown16Regular`) — **visible to Admin & Viewer**.
    - `Import Excel` (`Outline` button with leading `ArrowUpload16Regular`) — **visible to Admin only (hidden for Viewer)**.
    - `New Project` (`Primary` button with leading `Add16Regular`) — **visible to Admin only (hidden for Viewer)**.
- **Row 2 — Filters, Grouping, Reset & Zoom (`display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding-top: 12px; border-top: 1px solid #EFEFEF;`):**
  - **Left Filter Cluster (`display: flex; align-items: center; gap: 8px; flex-wrap: wrap;`):**
    - **Fiscal Year Select (`height: 32px`):** `FY` dropdown defaulting to current Fiscal Year (e.g., `FY27 (Oct 2026–Sep 2027)`), plus adjacent FYs (`FY25`, `FY26`, `FY27`, `FY28`) and `All Fiscal Years`.
    - **Multi-Filter Popovers (`height: 32px`, `border: 1px solid #A8A8A8`, `border-radius: 4px`, `#FFFFFF` bg; active border `#5236AB` + `#F2F1F9` bg with selected count badge `(N)`):**
      1. `SBU` (`CBPS`, `PGDC`, `GBS`, `EUSS`, `R&D`, `Tech Stack`, `WTPS`, `CAMS`)
      2. `Technology` (`AI`, `Web`, `RPA`, `App`, `Others`)
      3. `Charging Type` (`Chargeback`, `SHI`, `SCR`, `TBD`)
      4. `Client Engagement` (searchable checkbox list populated from `GET /api/engagements`)
      5. `Status` (`Not Started`, `In Progress`, `At Risk`, `Delayed`, `Completed`, `On Hold`)
      6. `RAG Health` (`Green`, `Amber`, `Red`)
    - **Group By Select (`height: 32px`):** Leading `GroupList16Regular` icon; options: `Group: None`, `Group: SBU`, `Group: Client Engagement`, `Group: Technology`, `Group: Charging Type`.
    - **One-Click Reset (`Label Only` Small button, `ArrowReset16Regular`):** Label `Reset`. Disabled when search is empty, all 6 filters are empty, FY is default current FY, and Group By is `None`.
  - **Right Zoom Segmented Control (`height: 32px`, `border: 1px solid #A8A8A8`, `border-radius: 4px`, `overflow: hidden`):**
    - 3 segments: `Month` | `Quarter` *(default)* | `Fiscal Year`.
    - Active segment: `#5236AB` bg, `#FFFFFF` SemiBold (`600`) `14px`. Inactive: `#FFFFFF` bg, `#333333` Regular (`400`) `14px`, hover `#F2F1F9`.

### 3. Interactive Gantt Timeline
- **Structure:** Synchronized split-pane grid inside the Gantt container (`display: flex; flex-direction: column; flex: 1; min-height: 0;`):
  - **Scrollable Body Wrapper (`flex: 1; overflow: auto; position: relative;`):** Houses a unified CSS Grid/Flex table where the left hierarchy columns are pinned with `position: sticky; left: 0; z-index: 20;` and the top header row is pinned with `position: sticky; top: 0; z-index: 30;` (top-left corner intersection `z-index: 40`).
  - **Sticky Left Hierarchy Pane (`width: 420px` desktop; `#FFFFFF` bg; `border-right: 1px solid #EFEFEF`; `box-shadow: 4px 0 8px -4px rgba(51, 51, 51, 0.08)`):**
    - **Header (`56px` height, `2px` bottom gradient `linear-gradient(90deg, #E31937 0%, #5236AB 100%)`):**
      - Columns: `Project / Lifecycle Phase` (`flex: 1`, left-aligned, `14px` SemiBold `#333333`) | `Status` (`96px`, left-aligned) | `RAG` (`68px`, center-aligned) | `%` (`44px`, right-aligned).
    - **Group Header Row (`36px` height, `#F6F8F9` bg, `border-bottom: 1px solid #EFEFEF`):**
      - Full-width left label with `ChevronDown16Regular` / `ChevronRight16Regular` toggle + Group Name (`14px` SemiBold `#200A58`) + subtle count tag (`{N} projects`, `12px` `#5C5C5C`). Right timeline canvas renders matching subtle `#F6F8F9` band with gridlines.
    - **Project Row (`48px` height, `#FFFFFF` bg, hover `#F2F1F9`, `border-bottom: 1px solid #EFEFEF`):**
      - Expand/Collapse chevron (`ChevronDown16Regular` / `ChevronRight16Regular`, `24px × 24px` target) + stacked text: **Project Name** (`14px` SemiBold `#333333`, truncated with ellipsis + title tooltip) above **Project Code · Client Engagement · Tech** (`12px` Regular `#5C5C5C`). Clicking the project title opens the Edit Drawer (Admin) or Read-Only Detail Drawer (Viewer).
      - Inline `Status` Subtle Label, `RAG` pill (`dot + text`), and right-aligned `{progressPercent}%` (`14px` Regular `#333333`).
      - **Row Quick Actions (Admin only, revealed on row hover/focus-within in far right of left pane):** `Edit16Regular` and `Delete16Regular` `Small` `Label Only` icon buttons (`#5C5C5C`, hover `#5236AB` / `#B00020`).
    - **Lifecycle Phase Row (`40px` height, `#FCFDFD` bg, hover `#F2F1F9`, `border-bottom: 1px solid #EFEFEF`):**
      - Indented `padding-left: 36px` with subtle `2px solid #E6E3F3` vertical guide line. Displays `Phase Name` (`14px` Regular `#333333`), Phase `Status` Subtle Label, empty RAG cell, and right-aligned `{progressPercent}%`.
  - **Scrollable Right Timeline Canvas (`min-width` driven by active zoom scale):**
    - **2-Tier Sticky Header (`56px` total = two `28px` rows, `#FFFFFF` bg, `2px` bottom gradient `linear-gradient(90deg, #E31937 0%, #5236AB 100%)`):**
      - **Month Zoom:** Tier 1 = `FYXX · Q1 (Oct–Dec)` ... `Q4 (Jul–Sep)` (`12px` SemiBold `#200A58`); Tier 2 = `Oct`, `Nov`, `Dec`, `Jan`, `Feb`, `Mar`, `Apr`, `May`, `Jun`, `Jul`, `Aug`, `Sep` (`84px` per month = `1008px` per FY).
      - **Quarter Zoom (Default):** Tier 1 = `FYXX (Oct YYYY – Sep YYYY)` (`12px` SemiBold `#200A58`); Tier 2 = `Q1 (Oct–Dec)`, `Q2 (Jan–Mar)`, `Q3 (Apr–Jun)`, `Q4 (Jul–Sep)` (`180px` per quarter = `720px` per FY).
      - **Fiscal Year Zoom:** Tier 1 = `Multi-Year Portfolio`; Tier 2 = `FY25`, `FY26`, `FY27`, `FY28` (`240px` per FY).
    - **Vertical Gridlines:** `1px solid #EFEFEF` at each sub-column boundary; `1px solid #C0C0C0` at Fiscal Year boundaries (`Oct 1`).
    - **Vertical "Today" Reference Marker:** `2px solid #E31937` vertical line spanning the full timeline body (`z-index: 15`, `pointer-events: none`), topped by a `Today` pill (`#E31937` bg, `#FFFFFF` `11px` SemiBold text, `padding: 2px 6px`, `border-radius: 4px`) anchored at the header bottom edge.
    - **Dual-Bar Rendering (Planned vs. Actual):**
      - **Project Planned Bar (Top track, `12px` height):** Track `#CBC3E6` with `1px solid #5236AB`, inner `% Progress` fill `#5236AB`, `border-radius: 3px`.
      - **Project Actual Bar (Bottom track, `8px` height, `margin-top: 4px` — rendered only when `actualStartDate` is present):** `#1AB977` (Completed or on/ahead of planned end), `#F1A425` (At Risk), or `#E31937` (Delayed / exceeds planned end), `border-radius: 2px`. If `actualStartDate` is set without `actualEndDate`, bar extends to `Today` (clamped `>= actualStartDate`) with a `2px dashed #333333` right edge. When no Actual dates exist, only the Planned bar renders vertically centered in the row.
      - **Phase Dual Bars:** Same structure with lighter visual weight — Planned bar `10px` height (`#E6E3F3` track, `1px solid #755EBC`, `#755EBC` progress fill); Actual bar `6px` height.
      - **Cross-FY Clipping:** Bars extending outside the active FY window (`< Oct 1` or `> Sep 30`) clip cleanly at the canvas boundary with `border-radius: 0` on the clipped side and a `10px` continuation arrow indicator (`◀` or `▶` in `#5236AB`) inside the clipped edge. Hover/focus tooltip always displays full start/end dates.
    - **Milestone Diamond Markers:** `12px × 12px` rotated square (`transform: rotate(45deg)`, `z-index: 12`) positioned on the Project row at `targetDate`:
      - Pending: `#200A58` fill, `2px solid #FFFFFF` outer stroke.
      - Completed: `#18A86C` fill, `2px solid #FFFFFF` outer stroke.
      - Hover / Keyboard Focus: Shows dark tooltip (`#1C1C1C` bg, `#FFFFFF` `12px` text, `padding: 6px 10px`, `border-radius: 4px`): `{Milestone Name}` / `Target: YYYY-MM-DD` / `Actual: YYYY-MM-DD (Completed)` or `Pending`.
  - **Timeline Legend Footer (`32px` height, `#F9FAFB` bg, `border-top: 1px solid #EFEFEF`, `padding: 0 16px`, `display: flex; align-items: center; gap: 16px; font-size: 12px; color: #5C5C5C;`):**
    - Swatches: Planned (`#CBC3E6` / `#5236AB` border), % Progress (`#5236AB`), Actual On Track (`#1AB977`), Actual Delayed (`#E31937`), Milestone Pending (`#200A58` diamond), Milestone Completed (`#18A86C` diamond), Today (`#E31937` vertical line).

### 4. Project / Lifecycle Phase / Milestone CRUD Drawer (`720px` Slide-Over)
- **Container:** Right-anchored slide-over drawer (`width: 720px`, `max-width: 100vw`, `height: 100vh`, `#FFFFFF` bg, `z-index: 200`) over semi-opaque backdrop (`rgba(51, 51, 51, 0.35)`).
- **Drawer Header (`64px` height, `padding: 16px 24px`, `border-bottom: 1px solid #EFEFEF`):**
  - Title (`H4` `20px` Regular `#1C1C1C`): `New Project`, `Edit Project — {Project Code}`, or `Project Details — {Project Code}` (Viewer Read-Only).
  - Close button (`Dismiss20Regular`, `Label Only` Icon-Only `32px`).
- **Drawer Body (`flex: 1; overflow-y: auto; padding: 24px; display: flex; flex-direction: column; gap: 24px;`):**
  - **Section 1 — Project Details (`H6` `16px` SemiBold `#333333`):** 2-column CSS grid (`grid-template-columns: 1fr 1fr; gap: 16px;`) containing all FR-1 attributes:
    - `Project Code*` (text input, unique), `Project Name*` (text input)
    - `Technology*` (select: `AI`, `Web`, `RPA`, `App`, `Others`), `SBU*` (select: `CBPS`, `PGDC`, `GBS`, `EUSS`, `R&D`, `Tech Stack`, `WTPS`, `CAMS`)
    - `Client Engagement*` (managed searchable combobox; typing an unmatched name reveals inline action `+ Create "{trimmedName}"` at bottom of dropdown list; trims whitespace and deduplicates case-insensitively), `Charging Type*` (select: `Chargeback`, `SHI`, `SCR`, `TBD`)
    - `Project Owner / PM*` (text input), `Status*` (select: 6 statuses)
    - `RAG Health*` (select with color dot indicator: `Green`, `Amber`, `Red`), `% Progress` (number input `0–100` with `%` suffix)
    - `Planned Start Date*`, `Planned End Date*` (`<input type="date">`, ISO `YYYY-MM-DD`)
    - `Actual Start Date` *(optional)*, `Actual End Date` *(optional)*
    - `Remarks / Notes` *(optional, spans 2 columns, `<textarea rows="3">`)*
  - **Auto-Expand Notice (Conditional):** When any phase's Planned Start/End falls outside the parent project's Planned Start/End, displays an informational banner (`#F2F1F9` bg, `1px solid #5236AB`, `Info16Regular` icon, `14px` `#333333`): *"Parent project planned dates will automatically expand to encompass all lifecycle phase dates when saved."*
  - **Section 2 — Lifecycle Phases (`H6` `16px` SemiBold `#333333` + Template Subtle Label `Standard SDLC` or `AI Lifecycle` + right-aligned `+ Add Custom Phase` `Outline` Small button):**
    - Vertical list (`gap: 12px`) of phase cards (`#F9FAFB` bg, `1px solid #EFEFEF`, `border-radius: 4px`, `padding: 12px`):
      - Top row: Order badge (`#1`..`#N`), editable `Phase Name*` input, `Status*` select, `% Progress` (`0–100`), Reorder Up (`ChevronUp16Regular`), Reorder Down (`ChevronDown16Regular`), Remove (`Delete16Regular`, `#B00020` on hover).
      - Bottom row (4-col date grid): `Planned Start*`, `Planned End*`, `Actual Start`, `Actual End`.
  - **Section 3 — Milestones (`H6` `16px` SemiBold `#333333` + right-aligned `+ Add Milestone` `Outline` Small button):**
    - Vertical list (`gap: 8px`) of milestone rows (`#FFFFFF` bg, `1px solid #EFEFEF`, `border-radius: 4px`, `padding: 12px`):
      - Fields: `Milestone Name*`, `Target Date*`, `Actual Date` *(optional)*, `Completed` checkbox, Remove (`Delete16Regular`).
- **Drawer Footer (`72px` height, `padding: 12px 24px`, `border-top: 1px solid #EFEFEF`, `#FFFFFF` bg, all buttons `Regular` `48px` `Rounded`):**
  - **Admin (Create):** Right-aligned `Cancel` (`Outline`) + `Create Project` (`Primary`).
  - **Admin (Edit):** Left-aligned `Delete Project` (`Danger Outline`, `Delete16Regular`); Right-aligned `Cancel` (`Outline`) + `Save Changes` (`Primary`).
  - **Viewer (Read-Only Detail View):** All inputs replaced with read-only definition pairs (`12px` `#5C5C5C` label above `14px` `#333333` value) and read-only Phases/Milestones tables; no add/edit/delete controls; footer contains only right-aligned `Close` (`Outline`).

### 5. Confirmation Dialogs (`z-index: 250`, centered over backdrop)
- **Technology-Switch Confirmation Dialog (`480px` width):**
  - Header: `Replace Lifecycle Phases?` + `Dismiss20Regular`.
  - Body: Warning icon (`Warning20Regular`, `#AB741A`) + copy: *"Changing Technology from **{oldTech}** to **{newTech}** switches the default lifecycle template to **{AI Lifecycle / Standard SDLC}**. Existing phases already contain dates or progress. Would you like to replace them or keep your current phases?"*
  - Footer (`Regular` `48px`): `Cancel` (`Label Only`) | `Keep Current Phases` (`Outline`) | `Replace Phases` (`Primary`).
- **Delete Project Confirmation Dialog (`440px` width):**
  - Header: `Delete Project {Project Code}?` + `Dismiss20Regular`.
  - Body: Error icon (`ErrorCircle16Filled`, `#B00020`) + copy: *"Are you sure you want to permanently delete **{Project Name}**? All **{phaseCount}** lifecycle phases and **{milestoneCount}** milestones associated with this project will also be permanently removed. This action cannot be undone."*
  - Footer (`Regular` `48px`): `Cancel` (`Outline`) + `Delete Permanently` (`Danger Primary`).

### 6. Excel Import Modal (`640px` Centered Modal, adapted from `components/modal-upload.md`)
- **Container:** `#FFFFFF` surface, `border-radius: 4px`, `width: 640px`, `max-width: 95vw`, `max-height: 90vh`, `display: flex; flex-direction: column;`, over `rgba(51, 51, 51, 0.35)` backdrop (`z-index: 200`).
- **Header Bar (`padding: 16px 24px`, `border-bottom: 1px solid #EFEFEF`):** Title `Import Projects from Excel` (`20px` Regular `#1C1C1C`) + Close button (`Dismiss20Regular`).
- **Body (`padding: 24px`, `overflow-y: auto`, `display: flex; flex-direction: column; gap: 16px;`):**
  1. **Template Download Strip:** `#F6F8F9` surface, `1px solid #EFEFEF`, `border-radius: 4px`, `padding: 12px 16px`, horizontal flex (`justify-content: space-between; align-items: center;`). Left: `Need the standardized Excel format?` (`14px` `#333333`) + subtext `Includes Projects, Phases, Milestones, and Reference sheets.` (`12px` `#5C5C5C`). Right: `Download Template` (`Outline` Small `32px`, `ArrowDownload16Regular`).
  2. **Dropzone Container (`modal-upload.md` tokens):** `1px dashed #A8A8A8` (`#F2F1F9` bg & `#5236AB` border on drag-over), `border-radius: 4px`, `padding: 32px 24px`, centered column (`gap: 8px`):
     - `ArrowUpload24Regular` (`#1C1C1C`)
     - `Drop your Excel file here, or ` + **`select from your device`** (`16px` SemiBold, `#1C1C1C` / `#5236AB` button)
     - Constraint copy: `Supported format: .xlsx only, up to 10 MB (max 1 workbook per import)` (`14px` `#5C5C5C`).
  3. **Selected File Card (Conditional — shown when file selected):** Mirrors `modal-upload.md` File Card (`#FFFFFF`, `1px solid #EFEFEF`, `padding: 12px 16px`, `border-radius: 4px`):
     - Ready: `DocumentTable20Regular` (`#5236AB`) + filename (`14px` SemiBold) + file size (`12px` `#5C5C5C`) + Remove (`Delete16Regular`).
     - Uploading: Same + percentage (`14px` `#1C1C1C`) + `3px` bottom progress bar (`#5236AB` fill over `#EFEFEF` track).
     - Failed (Client format/size error or Server `400`/`422`): `DocumentDismiss20Regular` (`#B00020`) + error summary in `#B00020` + Retry (`ArrowClockwise16Regular`) + Remove (`Delete16Regular`).
  4. **Import Options Toggle:** `#FFFFFF` bordered box (`1px solid #EFEFEF`, `border-radius: 4px`, `padding: 12px 16px`):
     - Checkbox (`18px × 18px`) + label **`Update existing projects`** (`14px` SemiBold `#333333`, **default: UNCHECKED / OFF**).
     - Helper copy (`12px` `#5C5C5C`): *"Off by default: rows with an existing Project Code will be flagged as duplicates and block the import. Turn on to update matching projects by Project Code."*
  5. **All-or-Nothing Validation Error Report Panel (Conditional — shown on `422`):**
     - **Error Banner:** `#F7E6E9` bg, `1px solid #B00020`, `padding: 12px 16px`, `ErrorCircle16Filled` (`#B00020`) + `"Import blocked: {errorCount} validation error(s) found. Existing data was not modified."` (`14px` SemiBold `#333333`, `role="alert"`).
     - **Error Report Table (`components/data-tables.md`):** Scrollable container (`max-height: 220px`, `overflow-y: auto`, `border: 1px solid #EFEFEF`), `2px` gradient header divider (`linear-gradient(90deg, #E31937 0%, #5236AB 100%)`), `36px` row height, columns:
       - `Sheet` (`90px`, e.g., `Projects`, `Phases`, `Milestones`)
       - `Row` (`60px`, right-aligned, e.g., `4`)
       - `Field` (`140px`, e.g., `Planned End Date`)
       - `Error Reason` (`flex: 1`, e.g., `Planned End Date cannot be earlier than Planned Start Date`)
- **Footer Action Bar (`padding: 16px 24px`, `border-top: 1px solid #EFEFEF`, right-aligned, `gap: 16px`, `Regular` `48px` buttons):**
  - `Cancel` (`Label Only`) + `Import Projects` (`Primary` — disabled when no valid `.xlsx` file is selected or upload is in progress).

### 7. Excel Export Menu
- **Dropdown Popover (`width: 260px`, `#FFFFFF` bg, `1px solid #EFEFEF`, `border-radius: 4px`, `box-shadow: 0 4px 12px rgba(51, 51, 51, 0.12)`, `padding: 4px 0`, `z-index: 150`):**
  - **Item 1:** `Export Filtered View` (`14px` SemiBold `#333333`) + subtext `{filteredCount} matching project(s)` (`12px` `#5C5C5C`).
  - **Item 2:** `Export All Projects` (`14px` SemiBold `#333333`) + subtext `{totalCount} total project(s)` (`12px` `#5C5C5C`).
  - Hover/Focus state on items: `#F2F1F9` bg, `#5236AB` title.

---

## Components & Tokens

### Approved CSS Custom Properties (`client/src/styles/tokens.css`)
All colors originate strictly from `foundations/colors.md` and `foundations/typography.md` Subtle Labels:

| Token Name | Hex / Value | Usage |
|---|---|---|
| `--font-family-base` | `'Source Sans Pro', 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif` | Global typography (`400`, `600` weights) |
| `--color-brand-primary` | `#5236AB` | Primary buttons, links, Planned progress fill, focus rings |
| `--color-brand-primary-dark` | `#200A58` | Hover text on primary, active labels, pending milestones |
| `--color-brand-primary-pressed` | `#3A2679` | Pressed primary button |
| `--color-brand-primary-soft` | `#F2F1F9` | Row hover, drag-over tint, active nav fill, info banner |
| `--color-brand-primary-200` | `#CBC3E6` | Primary button hover bg, Planned Gantt bar track |
| `--color-brand-primary-100` | `#E6E3F3` | Phase Planned bar track, outline focus fill |
| `--color-brand-primary-500` | `#755EBC` | Phase Planned progress fill |
| `--color-brand-red` | `#E31937` | Brand mark, "Today" marker, delayed Actual bar |
| `--color-gradient-brand` | `linear-gradient(90deg, #E31937 0%, #5236AB 100%)` | Table & Gantt header `2px` divider |
| `--color-bg-canvas` | `#F6F7F7` | App Shell main content background |
| `--color-bg-surface` | `#FFFFFF` | Cards, header, sidebar, modals, drawers, table rows |
| `--color-bg-subtle` | `#F6F8F9` | Group header rows, template strip, zebra/muted rows |
| `--color-text-primary` | `#333333` | Default headings, body, table text |
| `--color-text-strong` | `#1C1C1C` | Input text, modal titles, dark tooltip surface |
| `--color-text-muted` | `#5C5C5C` | Helper copy, subtitles, legend labels |
| `--color-text-disabled` | `#A8A8A8` | Disabled controls, input borders |
| `--color-border-subtle` | `#EFEFEF` | Row dividers, card borders, header bottom border |
| `--color-border-strong` | `#C0C0C0` | FY boundary lines, control borders |
| `--color-success` | `#1AB977` | On-track Actual Gantt bar |
| `--color-success-dark` | `#18A86C` | Completed Milestone diamond, Success badge border |
| `--color-warning` | `#F1A425` | At-Risk Actual Gantt bar |
| `--color-warning-dark` | `#AB741A` | Warning icons, Warning badge border |
| `--color-error` | `#B00020` | Danger buttons, validation errors, Error badge border |
| `--color-error-bg` | `#F7E6E9` | Blocking error banner surface |
| `--color-badge-default-bg` | `#EFEFEF` | Status: `Not Started` |
| `--color-badge-info-bg` | `#DEDAEC` | Status: `In Progress`, `Read-Only` badge |
| `--color-badge-success-bg` | `#D6EEE4` | Status: `Completed`, RAG: `Green` |
| `--color-badge-warning-bg` | `#F8ECD8` | Status: `At Risk` / `On Hold`, RAG: `Amber` |
| `--color-badge-error-bg` | `#ECD2D7` | Status: `Delayed`, RAG: `Red` |

### Component Inventory & Fluent UI Icons (`@fluentui/react-icons`)

| Component | Design System Ref | Fluent Icon / Tokens | Label / Content | Purpose |
|---|---|---|---|---|
| Role Switcher | `layout/app-shell.md` | `ShieldKeyhole16Regular`, `Eye16Regular`, `--color-border-strong` | `PMO Admin / Project Manager` / `Viewer / Executive` | Switches active `X-PMO-Role` context |
| Nav Rail Item | `layout/app-shell.md` | `GanttChart20Regular`, `--color-brand-primary` | Tooltip: `"Project Gantt Tracker"` | Active module navigation anchor |
| Search Input | `components/search.md` | `Search16Regular`, `Dismiss16Regular`, `40px` height | `"Search code, name, engagement, or owner..."` | Live search across FR-8 fields |
| Primary CTA | `components/buttons.md` | `Add16Regular`, `Small` (`32px`), `Primary` (`#5236AB`) | `"New Project"` | Opens Project CRUD Drawer (Admin only) |
| Import CTA | `components/buttons.md` | `ArrowUpload16Regular`, `Small` (`32px`), `Outline` | `"Import Excel"` | Opens Excel Import Modal (Admin only) |
| Export Menu Trigger | `components/buttons.md` | `ArrowDownload16Regular`, `ChevronDown16Regular`, `Small`, `Outline` | `"Export Excel"` | Opens Export Filtered / All menu (Both roles) |
| Filter Popover Trigger | `components/buttons.md` | `Filter16Regular`, `ChevronDown16Regular`, `32px` | `SBU`, `Technology`, `Charging Type`, `Client Engagement`, `Status`, `RAG Health` | Multi-criteria portfolio filtering |
| Group By Selector | `components/buttons.md` | `GroupList16Regular`, `ChevronDown16Regular`, `32px` | `"Group: None"` / `SBU` / `Client Engagement` / `Technology` / `Charging Type` | Regroups Gantt hierarchy rows |
| One-Click Reset | `components/buttons.md` | `ArrowReset16Regular`, `Small` (`32px`), `Label Only` | `"Reset"` | Restores default current FY & clears filters/search |
| Zoom Segmented Control | `components/buttons.md` | `--color-brand-primary` active fill, `32px` | `Month` / `Quarter` / `Fiscal Year` | Rescales Gantt timeline columns & headers |
| Row Expand / Collapse | `components/buttons.md` | `ChevronDown16Regular`, `ChevronRight16Regular` | `aria-label="Expand {name}"` | Toggles Groups and Project → Phase rows |
| Status & RAG Badges | `foundations/typography.md` | Subtle Label variants (`Default`, `Info`, `Success`, `Warning`, `Error`) | Status text; RAG `● Green` / `● Amber` / `● Red` | Scannable project/phase status & health |
| Milestone Marker | `components/data-visualization.md` | `12px` rotated diamond (`#200A58` / `#18A86C`), `#1C1C1C` tooltip | Milestone Name, Target/Actual Date, Status | Plots milestone target dates on timeline |
| Inline Engagement Combobox | `components/search.md` | `Add16Regular`, `ChevronDown16Regular` | Autocomplete + `+ Create "{name}"` | Selects or creates deduplicated engagement |
| Phase Reorder / Remove | `components/buttons.md` | `ChevronUp16Regular`, `ChevronDown16Regular`, `Delete16Regular` | Icon-only with `aria-label` | Reorders or removes lifecycle phases |
| Delete Project (Drawer) | `components/buttons.md` | `Delete16Regular`, `Regular` (`48px`), `Danger Outline` | `"Delete Project"` | Opens Delete Confirmation Dialog |
| Confirm Delete (Modal) | `components/buttons.md` | `Regular` (`48px`), `Danger Primary` (`#B00020`) | `"Delete Permanently"` | Permanently deletes project + phases + milestones |
| Excel Dropzone | `components/modal-upload.md` | `ArrowUpload24Regular`, `DocumentTable20Regular`, `DocumentDismiss20Regular`, `ArrowClockwise16Regular` | `"Drop your Excel file here, or select from your device"` | Single `.xlsx` file selection & status card |
| Error Report Table | `components/data-tables.md` | `--color-gradient-brand` header divider, `36px` rows | `Sheet`, `Row`, `Field`, `Error Reason` | Lists all-or-nothing import validation failures |

---

## User Interactions & Flow

| Trigger / Action | Expected UI Result |
|---|---|
| Initial Page Load | Defaults Fiscal Year filter to **current FY** (`Oct 1 – Sep 30`), Zoom to `Quarter`, Group By to `None`, fetches `GET /api/projects` and `GET /api/engagements`, renders Gantt with vertical "Today" marker. |
| Switch Role to `Viewer / Executive` | Updates `RoleContext` (`X-PMO-Role: viewer`), hides `New Project`, `Import Excel`, and row Edit/Delete buttons, displays `Read-Only` badge in header; retains Search, Filters, Group By, Zoom, Row Detail inspection, and `Export Excel`. |
| Type in Search Bar / Toggle Filters / Change Group By | Re-queries or filters Gantt rows immediately; shows active count badge `(N)` on active filter buttons; enables `Reset` button. Cross-FY projects appear whenever selected FY overlaps project span. |
| Click `Reset` | Clears search text, clears all 6 multi-filters, restores Fiscal Year to current FY, sets Group By to `None`, and disables `Reset`. |
| Click Zoom (`Month` / `Quarter` / `Fiscal Year`) | Updates timeline header tiers (`FYXX` / `Q1–Q4` / Months) and rescales all Planned/Actual bars, Milestones, and Today marker seamlessly via shared `ganttScale.ts`. |
| Click Group or Project Chevron | Smoothly expands or collapses child rows; toggles `aria-expanded`. |
| Hover or Focus Bar / Milestone | Displays dark `#1C1C1C` tooltip with exact Planned/Actual dates, `% Progress`, Status (for bars) or Milestone Name, Target Date, Actual Date, and Completed status (for diamonds). |
| Click `New Project` (Admin) | Opens `720px` CRUD Drawer in Create mode; focus moves to `Project Code`. Selecting `Technology = AI` auto-populates the 6 AI Lifecycle phases; `Web`/`RPA`/`App`/`Others` auto-populates the 6 Standard SDLC phases. |
| Type New Client Engagement Name | Autocomplete filters existing engagements case-insensitively; if no exact match exists, displays `+ Create "{trimmedName}"`. Selecting it marks the new engagement for inline creation (deduplicated on save) and updates the Engagement filter dropdown immediately after save. |
| Switch `Technology` on Existing Project | If switching between two Standard SDLC options (e.g., `Web` → `RPA`), updates silently without prompt. If switching between `AI` ↔ Standard SDLC AND any existing phase has dates or `% Progress > 0`, opens **Tech-Switch Confirmation Dialog** (`Replace Phases` / `Keep Current Phases` / `Cancel`). |
| Click `Save Changes` / `Create Project` | Runs client Zod validation first; on valid submit calls `POST/PUT /api/projects`. On success: closes drawer, refreshes Gantt immediately, shows non-blocking Success toast. On validation error (`400`/`409`): keeps drawer open, preserves 100% of entered form data, scrolls to first invalid field. |
| Click Project Row (Viewer) | Opens `720px` Drawer in Read-Only Detail view showing all FR-1 attributes, Lifecycle Phases table, and Milestones table without write controls. |
| Click `Delete Project` (Admin) | Opens Delete Confirmation Dialog listing phase & milestone counts. Clicking `Delete Permanently` calls `DELETE /api/projects/:id`, closes both dialog and drawer, refreshes Gantt, and shows Success toast. |
| Click `Import Excel` (Admin) | Opens `640px` Excel Import Modal; focus moves to `Download Template` / Dropzone. **"Update existing projects"** defaults to **OFF**. |
| Upload `.xlsx` in Import Modal | Shows uploading file card with `3px` progress bar. On `200`: closes modal, refreshes Gantt & Engagements list, displays Success toast (`created`, `updated`, `engagementsCreated`). On `422`: displays red error banner + scrollable `Sheet / Row / Field / Error Reason` table; keeps modal open and existing DB untouched. |
| Click `Export Excel` → Choose Scope | If chosen scope has `>= 1` project, calls `GET /api/excel/export?scope=filtered\|all` and downloads `.xlsx`. If `0` projects match (or API returns `400 EMPTY_EXPORT`), displays Warning toast notification and does NOT trigger a file download. |

---

## Validation & Error Handling

| Condition | UI Feedback / Message | Placement |
|---|---|---|
| Missing required project/phase/milestone field | `"{Field Name} is required."` | Inline `#B00020` error beneath field (`aria-describedby`, `role="alert"`) + `#B00020` input border |
| `Planned End Date < Planned Start Date` or `Actual End Date < Actual Start Date` | `"End date cannot be earlier than start date."` | Inline `#B00020` error beneath the End Date input; blocks save without clearing form |
| Duplicate `Project Code` (`409 Conflict`) | `"Project Code '{code}' already exists. Please enter a unique code."` | Inline `#B00020` error beneath `Project Code` + top summary alert in drawer |
| `% Progress` outside `0–100` | `"Progress must be between 0 and 100."` | Inline `#B00020` error beneath `% Progress` |
| Phase planned dates outside parent planned span | `"Parent project planned dates will automatically expand to encompass all lifecycle phase dates when saved."` | Non-blocking Info banner (`#F2F1F9`, `1px solid #5236AB`) above Lifecycle Phases section |
| Non-`.xlsx` file or file `> 10 MB` in Import Modal | `"Unsupported file format. Please upload a .xlsx file up to 10 MB."` | Failed File Card subtext (`#B00020`) + `role="alert"`; keeps `Import Projects` disabled |
| Excel schema/header mismatch or empty workbook (`400`) | `"Invalid workbook format: {missingSheetOrHeaders}. Download the template and try again."` | Error Banner (`#F7E6E9`, `#B00020`) inside Import Modal (`role="alert"`) |
| Excel row validation failures (`422` All-or-Nothing) | `"Import blocked: {N} validation error(s) found. Existing data was not modified."` + structured table (`Sheet`, `Row`, `Field`, `Error Reason`) | Error Banner + scrollable Data Table inside Import Modal |
| Empty Export (`0` matching projects / `400 EMPTY_EXPORT`) | `"No projects available to export for the selected view. Adjust your filters or add projects first."` | Dismissible Warning Toast (`#FEF6E9` bg, `1px solid #AB741A`, `role="alert"`) top-right of viewport |
| Unauthorized write/import (`403 Forbidden`) | `"You do not have permission to perform this action in Viewer / Executive mode."` | Dismissible Error Banner/Toast (`#F7E6E9`, `#B00020`, `role="alert"`) |
| Unexpected API / Network `500` error | `"Something went wrong. Please try again."` | Dismissible Error Banner at top of active modal/drawer or workspace |

---

## Component States

### Loading
- **Gantt Initial / Filter Reload:** Left hierarchy pane displays 6 shimmering skeleton rows (`#EFEFEF` pulse blocks, `48px` height); timeline header remains visible; toolbar controls stay visible with subtle `opacity: 0.7` during fetch.
- **Drawer Save / Delete / Import Submit:** Primary/Danger button shows inline spinner + `"Saving..."` / `"Deleting..."` / `"Importing..."` label and sets `disabled` to prevent double submission.

### Empty States
- **Empty Workspace (`totalProjects === 0`):** Centered inside Gantt container below the header divider:
  - `48px` circular badge (`#F2F1F9` bg) with `GanttChart20Regular` (`#5236AB`).
  - Heading (`H4` `20px` `#333333`): `"No projects tracked yet"`
  - Copy (`Body 1` `14px` `#5C5C5C`):
    - *Admin:* `"Create your first project or import an Excel workbook to start tracking delivery schedules."` + **Regular `48px` Primary CTA** `New Project` + **Regular `48px` Outline CTA** `Import Excel`.
    - *Viewer:* `"No projects have been added to this workspace yet."` *(no write/import CTAs)*.
- **No-Results Filtered State (`totalProjects > 0 && filteredProjects === 0`):** Centered inside Gantt container:
  - `48px` circular badge (`#EFEFEF` bg) with `Search16Regular` (`#5C5C5C`).
  - Heading (`H4` `20px` `#333333`): `"No matching projects"`
  - Copy (`Body 1` `14px` `#5C5C5C`): `"No projects match your current search or filter criteria."`
  - **Regular `48px` Outline CTA:** `Reset all filters` (`ArrowReset16Regular`).

### Disabled States & Role Enforcement Matrix

| Control / Action | PMO Admin / Project Manager | Viewer / Executive |
|---|---|---|
| Search, Multi-Filters, Group By, Reset, FY Select, Zoom | Enabled | Enabled |
| Expand/Collapse Groups & Phases, Tooltips | Enabled | Enabled |
| `Export Excel` (`Filtered View` / `All Projects`) | Enabled | Enabled |
| `New Project` CTA | Visible & Enabled | **Hidden** |
| `Import Excel` CTA & Modal | Visible & Enabled | **Hidden** |
| Row Edit / Delete Quick Actions | Visible on hover/focus | **Hidden** |
| Clicking Project Row | Opens **Edit Drawer** | Opens **Read-Only Detail Drawer** |
| Inline Client Engagement Creation | Enabled | **Not Rendered** (read-only view) |
| `Reset` Toolbar Button | Disabled when filters are already at defaults | Disabled when filters are already at defaults |
| `Import Projects` Modal Submit | Disabled when no valid `.xlsx` selected or uploading | N/A (Modal inaccessible) |
| Phase Reorder Up (`#1`) / Down (`#last`) | Disabled at list boundaries | N/A (Read-only) |

---

## Accessibility (WCAG 2.1 AA)

- **Keyboard & Focus:**
  - Visually hidden `"Skip to main content"` link as the first focusable element inside `<header>` (visible on `Tab`).
  - All interactive controls (`buttons`, `inputs`, `selects`, `combobox`, `Gantt expand chevrons`, `bars/milestones`, `modal/drawer triggers`) use native semantic elements with visible `2px solid #5236AB` focus rings (`2px solid #610012` on `Danger Primary`).
  - Modals and Slide-Over Drawer trap focus while open, close on `Escape` (closing nested Confirmation Dialog first without closing the parent Drawer), and return focus to the triggering element on close.
  - Filter popovers and Export dropdown support `Enter`/`Space` open, `ArrowUp`/`ArrowDown` navigation, and `Escape` close.
- **ARIA & Screen Reader:**
  - Landmarks: `<header>`, `<aside><nav aria-label="Primary navigation">`, `<main id="main-content">`, `<div role="search">` for Search Bar.
  - Gantt container carries `role="region"` and `aria-label="Project Gantt Chart Timeline"`; project expand buttons carry `aria-expanded="true|false"` and `aria-controls="phases-{projectId}"`.
  - Milestone diamonds and timeline bars are keyboard-focusable (`tabIndex={0}`) with descriptive `aria-label` (e.g., `"Milestone: UAT Sign-off, Target 2027-03-15, Pending"`).
  - Inline validation messages link via `aria-describedby` + `aria-invalid="true"`; toast notifications and import error banners use `role="alert"` (errors/warnings) or `role="status"` + `aria-live="polite"` (success/counts).
  - Decorative Fluent UI icons inside labeled buttons carry `aria-hidden="true"`; icon-only buttons carry explicit `aria-label` attributes.
- **Contrast & Non-Color Cues:**
  - Primary text `#333333` on `#FFFFFF` (`12.6:1`) and `#F6F7F7` (`11.8:1`); `#FFFFFF` on `#5236AB` (`7.9:1`); `#FFFFFF` on `#B00020` (`7.3:1`); muted text `#5C5C5C` on `#FFFFFF` (`6.7:1`) — all exceed WCAG AA (`4.5:1`).
  - RAG Health (`Green`/`Amber`/`Red`) and Status never rely on color alone: always paired with visible text labels inside Subtle Labels. Milestones distinguish Pending vs. Completed via both color and tooltip/table status text.

---

## Responsive Behavior

- **Desktop (`>= 992px`):**
  - Pinned `64px` Navigation Rail + `64px` Global Header.
  - 2-row Workspace Toolbar sits inline without wrapping on `>= 1200px`; left Gantt sticky pane `420px` wide (all 4 columns visible: Name, Status, RAG, `%`); CRUD Drawer `720px` slide-over.
- **Tablet (`768px – 991px`):**
  - Navigation Rail collapses to a toggleable slide-over drawer (`Navigation20Regular` in Global Header).
  - Toolbar Row 1 search reduces to `280px`; Row 2 filters wrap cleanly with `8px` gap.
  - Left Gantt sticky pane narrows to `300px` (collapses `%` column into Project subtitle metadata); CRUD Drawer widens to `min(640px, 92vw)`.
- **Mobile (`< 576px`):**
  - Global Header shows hamburger toggle, Brand mark, compact Role icon switcher, and Avatar (`padding: 0 16px`).
  - Main Content padding reduces to `16px`. Toolbar Row 1 stacks Search full-width above action buttons; Row 2 filters collapse into a single `Filters ({activeCount})` button opening a full-screen filter sheet, leaving FY selector and Zoom control visible.
  - Left Gantt sticky pane narrows to `190px` (Project Code/Name + RAG dot only; Status & `%` visible on tap in Detail Drawer) with horizontal swipe scrolling on the right timeline canvas.
  - CRUD Drawer and Excel Import Modal render full-screen (`width: 100vw; height: 100vh; border-radius: 0;`) with single-column form fields (`grid-template-columns: 1fr`).

---

## Open Questions / Conflicts
None. *(All requirements in `CR-001` and contracts in `plans/CR-001-plan.md` align cleanly with `Roles/UIUX/` design tokens and components.)*

---

## Handoff
- **Next Role:** **Planner Agent** *(Feasibility check — Task `T-02` — before Developer execution of `T-07`–`T-10`)*
