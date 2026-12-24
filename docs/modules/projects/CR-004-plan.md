# Implementation Plan: CR-004 - Post-Restructure Local Styling Fix, Static Asset MIME Safety & PMO Platform Path Alignment

## Metadata
- **Source CR:** `docs/change-requests/CR-004.md`
- **Date:** `2026-12-24`
- **Plan Status:** `Ready`
- **UI/UX Impact:** `Yes`

## Audit Findings
1. **CSS & JS Integrity:** `static/styles/tokens.css` (1,783 bytes, balanced braces/comments) and `static/styles/shell.css` (40,604 bytes, 313/313 balanced braces, 30/30 balanced comments) are valid UTF-8 without BOM; all relative ES module imports across `static/js/app.js`, `static/js/shared/*`, and `static/js/modules/gantt/timeline.js` resolve cleanly.
2. **Root Causes of Local Styling Issues After Rename/Move (`PMO - Gantt` → `PMO Platform`):**
   - **Broken `.venv\Scripts\uvicorn.exe` Shim:** Moving the folder broke the hardcoded interpreter path inside `.venv\Scripts\uvicorn.exe` (exits with code `1`), whereas `.\.venv\Scripts\python.exe -m uvicorn` runs cleanly.
   - **Stale Browser Cache After `app.css` → `shell.css` Rename:** FastAPI `FileResponse` / `StaticFiles` served `/` and `/static/` without `Cache-Control: no-cache`, allowing browsers to serve a cached `index.html` pointing at the deleted `/static/styles/app.css` (`404`).
   - **Windows MIME-Type Guard:** Explicitly register `.css` (`text/css`) and `.js` (`application/javascript`) in `app/main.py` so Windows Registry overrides can never cause browsers to ignore stylesheets or ES modules.

## Changes
1. **`app/main.py`:** Register explicit `.css`/`.js` MIME types via `mimetypes.add_type()` and add a `Cache-Control: no-cache` middleware for `/` and `/static/`.
2. **`static/index.html`:** Append `?v=4` cache-busting query strings to `tokens.css`, `shell.css`, and `app.js`.
3. **`tests/projects/test_projects_api.py`:** Assert HTTP `200`, valid `Content-Type` (`text/css` / `javascript`), and `no-cache` headers across `/`, both CSS files, and all 8 ES module files.
4. **`README.md`:** Update local run command to `.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000` and document `CR-001`–`CR-004`.
