# PMO Project Gantt Chart — Master Requirements Specification

## Document Control
- **Last Updated:** `2026-12-22`
- **Owner:** Business Analyst
- **Approved Change Requests:** `CR-001`

---

## 1. Product Overview
A web-based Gantt chart module designed to track PMO projects and their lifecycle phases across Strategic Business Units (SBUs), technologies, client engagements, and charging types, aligned to the organization's **October 1 – September 30** fiscal year. This module is the foundational component of a broader PMO platform.

---

## 2. User Roles & Permissions
| Role | Capabilities | Restrictions |
| :--- | :--- | :--- |
| **PMO Admin / Project Manager** | Full CRUD on projects, lifecycle phases, and milestones; inline creation of Client Engagements; download Excel import template; bulk import `.xlsx` files (including optional update of existing `Project Code`s); export `.xlsx` files; view, search, filter, group, and zoom the Gantt chart. | None within module scope. |
| **Viewer / Executive** | Read-only access to the Gantt chart and project/phase details; search, filter, group, and zoom controls; export filtered or full project data to `.xlsx`. | Cannot create, edit, delete, or import projects, phases, milestones, or Client Engagements. |

---

## 3. Core Domain Rules

### 3.1 Project Attributes (`CR-001` / `FR-1`)
- **Project Code** *(Required, unique)*
- **Project Name** *(Required)*
- **Technology** *(Required)*: `AI` | `Web` | `RPA` | `App` | `Others`
- **SBU** *(Required)*: `CBPS` | `PGDC` | `GBS` | `EUSS` | `R&D` | `Tech Stack` | `WTPS` | `CAMS`
- **Client Engagement** *(Required)*: Managed autocomplete list with inline creation and case-insensitive, trimmed deduplication (`FR-4`).
- **Charging Type** *(Required)*: `Chargeback` | `SHI` | `SCR` | `TBD`
- **Project Owner / PM** *(Required)*
- **Status** *(Required)*: `Not Started` | `In Progress` | `At Risk` | `Delayed` | `Completed` | `On Hold`
- **RAG Health** *(Required)*: `Green` | `Amber` | `Red`
- **Planned Start Date & Planned End Date** *(Required)*
- **Actual Start Date & Actual End Date** *(Optional)*
- **% Progress** *(0–100%)*
- **Remarks / Notes** *(Optional)*

### 3.2 Lifecycle Phase Templates (`CR-001` / `FR-2`, `FR-3`)
- **Standard SDLC (`Web`, `RPA`, `App`, `Others`):**
  1. Initiation
  2. Requirements & Design
  3. Build / Development
  4. Testing / UAT
  5. Deployment
  6. Hypercare / Closure
- **AI Lifecycle (`AI`):**
  1. Problem Framing & Feasibility
  2. Data Collection & Prep
  3. Model Development & Training
  4. Evaluation & Validation
  5. Deployment & Integration
  6. Monitoring & Maintenance
- Phases are customizable per project (edit Planned/Actual dates, % Progress, Status; rename, reorder, add custom phases, or skip/remove inapplicable phases). Projects also support **Milestones** (name, target date, optional actual/completed status).
- Switching Technology between `AI` and Standard SDLC on a project with existing phase data requires user confirmation before replacing phases.

### 3.3 Fiscal Year Calendar (`CR-001` / `FR-5`)
- **Fiscal Year Span:** October 1 – September 30, named by ending calendar year (e.g., `FY27` = Oct 1, 2026 – Sep 30, 2027).
- **Fiscal Quarters:** `Q1` (Oct–Dec), `Q2` (Jan–Mar), `Q3` (Apr–Jun), `Q4` (Jul–Sep).
- Projects spanning multiple fiscal years appear in all overlapping Fiscal Year filter views.

---

## 4. Functional Capabilities (`CR-001`)
1. **Gantt Chart Visualization (`FR-6`):** Expandable/collapsible Project → Lifecycle Phase hierarchy with Milestones, Planned vs. Actual timeline comparison, % Progress, Status, RAG Health, `FYXX` / `Q1`–`Q4` headers, "Today" marker, Month/Quarter/Fiscal Year zoom levels, defaulting to the current Fiscal Year.
2. **Form-Based CRUD (`FR-7`):** Structured forms to create, edit, and delete projects, phases, and milestones with delete confirmation and validation (`End Date >= Start Date`, unique `Project Code`).
3. **Search, Filtering & Grouping (`FR-8`):** Search by Project Code, Project Name, Client Engagement, or Owner/PM; filter by Fiscal Year, SBU, Technology, Charging Type, Client Engagement, Status, and RAG Health; group by SBU, Client Engagement, Technology, Charging Type, or None; one-click Reset.
4. **Excel Import (`FR-10`):** Downloadable `.xlsx` template with reference values; bulk `.xlsx` upload for projects, phases, and milestones; **all-or-nothing** validation with sheet/row-level error reporting; automatic creation of new Client Engagements; auto-population of default lifecycle phases when omitted; duplicate `Project Code` rejection by default with an optional **"Update existing projects"** toggle.
5. **Excel Export (`FR-11`):** Export either the currently filtered view or all projects (with phases and milestones) to an import-compatible `.xlsx` workbook; graceful handling of empty export sets.

---

## 5. Out of Scope (Current Release)
- User authentication, SSO, and enterprise directory integration (deferred to PMO platform foundation CR).
- Drag-and-drop Gantt bar rescheduling/resizing.
- Sub-tasks below lifecycle phases and dependency links (e.g., Finish-to-Start auto-scheduling).
- CSV import/export and PDF/image report generation.
- Project financials, budgets, invoicing, or chargeback amount calculations.
- Resource capacity planning, notifications, and audit history logs.

---

## 6. Traceability & Acceptance Criteria
Full Acceptance Criteria (`AC-1` – `AC-13`) and Edge Cases are defined in [Change Requests/CR-001.md](Change%20Requests/CR-001.md).
