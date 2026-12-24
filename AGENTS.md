# PMO Platform — Always-On Multi-Agent Workflow Rules

This file governs **every** Change Request (CR), new feature/module, and bug fix in **PMO Platform**. The main orchestrator agent must follow this handoff chain automatically whenever a user requests a CR or invokes the Business Analyst — the user should **never** have to repeat these instructions.

## 1. Current Repository Paths
- **Client inputs:** `docs/input/`
- **Change Requests:** `docs/change-requests/CR-XXX.md`
- **Architecture docs:** `docs/architecture/decisions.md`, `docs/architecture/dependencies.md`
- **Per-module deliverables** (e.g. `projects`, `resources`, `dashboard`, `gantt`):
  - Requirements: `docs/modules/<module>/requirements.md`
  - Implementation plan: `docs/modules/<module>/CR-XXX-plan.md`
  - UI/UX design spec: `docs/modules/<module>/CR-XXX-design.md`
  - UI/UX review: `docs/modules/<module>/CR-XXX-ui-review.md`
  - QA verification report: `docs/modules/<module>/CR-XXX-report.md`
- **Role playbooks:** `Roles/Business Analyst/`, `Roles/Planner/`, `Roles/UIUX/`, `Roles/Developer/`, `Roles/QA/`
- **Backend / Frontend / Tests:** `app/core/`, `app/modules/<module>/`, `static/styles/`, `static/js/shared/`, `static/js/modules/<module>/`, `tests/`

## 2. Mandatory CR Handoff Chain
Whenever a CR is drafted, approved, or implemented, **explicitly invoke each role subagent via `invoke_subagent`** in order. Do **not** skip gates or silently collapse roles into a single self-review:

1. **Business Analyst (`business-analyst`)**
   - Drafts `docs/change-requests/CR-XXX.md` (`Status: Draft`) with deterministic `AC-X`, `UI/UX Impact`, and numbered Open Questions.
   - **Hard Gate:** Stop and ask the Client (user) for explicit approval before changing status to `Status: Approved` or starting Step 2.
2. **Planner (`planner`)**
   - Runs **only** once `CR-XXX.md` is `Status: Approved`.
   - Produces `docs/modules/<module>/CR-XXX-plan.md` (plus ADR/dependency updates if needed).
3. **UI/UX Designer (`uiux`)** *(required whenever `UI/UX Impact: Yes`)*
   - Produces `docs/modules/<module>/CR-XXX-design.md` covering layout, design tokens, states, accessibility, and responsive rules before implementation starts.
4. **Developer (`developer`)**
   - Implements tasks from `CR-XXX-plan.md` (and `CR-XXX-design.md` when applicable) inside modular boundaries:
     - `app/core/` and `static/js/shared/` must remain domain-agnostic (zero imports from `modules/`).
     - Automated tests run via `.\.venv\Scripts\python.exe -m pytest tests -p no:cacheprovider -v`.
5. **Post-Dev Reviews (`planner` + `uiux` if `UI/UX Impact: Yes`)**
   - Independent review of implemented changes against `CR-XXX-plan.md` and `CR-XXX-design.md` (`docs/modules/<module>/CR-XXX-ui-review.md`).
   - Any `FAIL` returns to **Developer** before QA runs.
6. **QA Engineer (`qa`)**
   - Independent verification against every `AC-X` from `docs/change-requests/CR-XXX.md` and real test outputs.
   - Produces `docs/modules/<module>/CR-XXX-report.md` with `Verdict: PASS | FAIL | BLOCKED`.
   - Any `FAIL` returns to **Developer** (up to Cycle 3; if still blocked after Cycle 3, escalate to **Planner**).
7. **Client Sprint Review**
   - Present the final summary, QA report path, and local verification URL (`http://127.0.0.1:8000`).

## 3. Handling Read-Only Subagents Cleanly
- Custom subagents under `.agents/agents/*.md` may run with read-only tools (no direct disk writes or shell execution).
- **That is NOT a reason to skip invoking them.** Always invoke the role subagent at its gate to produce its plan, design spec, review, patch guidance, or QA verdict; then the **main orchestrator** saves the subagent's exact approved output to the target file path and runs `pytest` / smoke checks, feeding the real test output back to the `qa` subagent when issuing its final verdict.
- Report transparently which subagents were invoked at each step.

## 4. Architecture Guardrails
- Keep `app/core/` and `static/js/shared/` strictly domain-agnostic (`tests/test_migrations.py` enforces this).
- Update `?v=` cache-busting query strings in `static/index.html` whenever stylesheets or entry scripts change.
- Run local servers/tests with `.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000` and `http://127.0.0.1:8000`.
