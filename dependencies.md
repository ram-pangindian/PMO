# Approved Dependencies (`CR-001`)

All Python packages are installed inside the isolated project virtual environment (`.venv/`) via `requirements.txt`.

| Package | Version | Purpose |
|---|---|---|
| `fastapi` | `>=0.115.0` | REST API framework, Pydantic validation, static frontend serving |
| `uvicorn[standard]` | `>=0.32.0` | ASGI web server for local development and runtime |
| `openpyxl` | `>=3.1.0` | 4-sheet `.xlsx` template generation (with dropdown validations), bulk import parsing, and filtered/full export |
| `python-multipart` | `>=0.0.12` | Multipart form-data parsing for `.xlsx` file uploads |
| `pytest` | `>=8.3.0` | Automated unit and API integration test runner |
| `httpx` | `>=0.27.0` | Required by FastAPI `TestClient` for in-process API integration testing |

*Standard library modules used:* `sqlite3` (transactional relational storage), `datetime` (UTC/ISO calendar math), `uuid`, `io`, `re`, `pathlib`.
