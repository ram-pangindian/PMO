# PMO Platform

A modular web-based PMO platform for managing projects, technology-driven lifecycle phases (`AI` vs. Standard SDLC), milestones, client engagements, and `.xlsx` bulk import/export aligned to an **October 1 – September 30** Fiscal Year calendar.

## Tech Stack
- **Backend:** Python 3.12 (`.venv`), FastAPI (`app/main.py`, `app/core/`, `app/modules/`), Uvicorn, SQLite (`data/pmo.db`), `openpyxl`
- **Frontend:** Vanilla ES Modules + CSS Custom Properties (`static/styles/`, `static/js/shared/`, `static/js/modules/`) compliant with `docs/modules/projects/CR-001-design.md`
- **Testing:** `pytest` + FastAPI `TestClient` (`tests/`)

## Local Setup & Run

```powershell
# 1. Create and activate the isolated virtual environment
py -m venv .venv
.\.venv\Scripts\Activate.ps1

# 2. Install dependencies inside .venv
pip install -r requirements.txt

# 3. Run the application (use python -m uvicorn so moved .venv shims never break on Windows)
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Open `http://127.0.0.1:8000` in your browser.

## Running Automated Tests

```powershell
.\.venv\Scripts\python.exe -m pytest tests -v
```

## Key Features (`CR-001`)
- **Lifecycle Templates:** Auto-populates 6 Standard SDLC phases (`Web`, `RPA`, `App`, `Others`) or 6 AI Lifecycle phases (`AI`), with full per-project customization and Technology-switch confirmation.
- **Fiscal Year Alignment:** October 1 – September 30 (`FYXX`, `Q1`–`Q4`), cross-FY overlap filtering, Month/Quarter/Fiscal Year zoom, and a vertical "Today" marker.
- **Portfolio Controls:** Search, multi-select filtering (`SBU`, `Technology`, `Charging Type`, `Client Engagement`, `Status`, `RAG Health`, `Fiscal Year`), grouping, and one-click Reset.
- **Role Enforcement:** `PMO Admin / Project Manager` vs. `Viewer / Executive` (`X-PMO-Role` enforced on every mutating/import API route).
- **Excel (`.xlsx`) Import & Export:** Downloadable 4-sheet template (`Projects`, `Phases`, `Milestones`, `Reference`), atomic all-or-nothing import with sheet/row/field error reporting and optional `Update existing projects` toggle, plus Filtered or Full export.
