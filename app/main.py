from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncIterator, List, Optional

from fastapi import Depends, FastAPI, File, Form, Header, Query, Request, Response, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .database import BASE_DIR, init_db
from .domain import (
    AI_LIFECYCLE_PHASES,
    CHARGING_TYPES,
    PROJECT_STATUSES,
    RAG_HEALTHS,
    SBUS,
    STANDARD_SDLC_PHASES,
    TECHNOLOGIES,
    get_current_fiscal_year,
)
from .schemas import EngagementIn, ProjectUpsertIn
from .services.excel_service import (
    export_workbook_bytes,
    generate_template_bytes,
    import_workbook,
)
from .services.project_service import (
    AppError,
    create_or_get_engagement,
    create_project,
    delete_project,
    get_project_by_id,
    list_engagements,
    list_projects,
    update_project,
)

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB
XLSX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _parse_multi_param(values: Optional[List[str]]) -> Optional[List[str]]:
    if not values:
        return None
    parsed: List[str] = []
    for raw in values:
        for part in raw.split(","):
            s = part.strip()
            if s:
                parsed.append(s)
    return parsed or None


def require_admin_role(x_pmo_role: Optional[str] = Header(default="admin")) -> str:
    role = (x_pmo_role or "admin").strip().lower()
    if role != "admin":
        raise AppError(
            403,
            "You do not have permission to perform this action in Viewer / Executive mode.",
            "FORBIDDEN",
        )
    return role


@asynccontextmanager
async def _lifespan(_app: FastAPI) -> AsyncIterator[None]:
    init_db()
    yield


def create_app() -> FastAPI:
    app = FastAPI(title="PMO Project Gantt Chart Tracker", version="1.0.0", lifespan=_lifespan)

    @app.exception_handler(AppError)
    async def app_error_handler(_request: Request, exc: AppError) -> JSONResponse:
        body: dict = {"code": exc.code, "message": exc.message}
        if exc.details is not None:
            body["errors"] = exc.details
        return JSONResponse(status_code=exc.status_code, content=body)

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        formatted = []
        for err in exc.errors():
            loc = ".".join(str(x) for x in err.get("loc", []) if x != "body")
            formatted.append({"field": loc or "request", "message": err.get("msg", "Invalid value")})
        return JSONResponse(
            status_code=400,
            content={
                "code": "VALIDATION_ERROR",
                "message": formatted[0]["message"] if formatted else "Validation failed",
                "errors": formatted,
            },
        )

    @app.get("/api/meta")
    def get_meta() -> dict:
        return {
            "technologies": list(TECHNOLOGIES),
            "sbus": list(SBUS),
            "chargingTypes": list(CHARGING_TYPES),
            "statuses": list(PROJECT_STATUSES),
            "ragHealths": list(RAG_HEALTHS),
            "standardSdlcPhases": list(STANDARD_SDLC_PHASES),
            "aiLifecyclePhases": list(AI_LIFECYCLE_PHASES),
            "currentFiscalYear": get_current_fiscal_year(),
        }

    @app.get("/api/engagements")
    def api_list_engagements() -> list:
        return list_engagements()

    @app.post("/api/engagements")
    def api_create_engagement(
        payload: EngagementIn, _role: str = Depends(require_admin_role)
    ) -> JSONResponse:
        eng, created = create_or_get_engagement(payload.name)
        return JSONResponse(status_code=201 if created else 200, content=eng)

    @app.get("/api/projects")
    def api_list_projects(
        search: Optional[str] = Query(default=None),
        fiscalYear: Optional[str] = Query(default=None),
        sbu: Optional[List[str]] = Query(default=None),
        technology: Optional[List[str]] = Query(default=None),
        chargingType: Optional[List[str]] = Query(default=None),
        clientEngagementId: Optional[List[str]] = Query(default=None),
        status: Optional[List[str]] = Query(default=None),
        ragHealth: Optional[List[str]] = Query(default=None),
    ) -> dict:
        return list_projects(
            search=search,
            fiscal_year=fiscalYear,
            sbus=_parse_multi_param(sbu),
            technologies=_parse_multi_param(technology),
            charging_types=_parse_multi_param(chargingType),
            engagement_ids=_parse_multi_param(clientEngagementId),
            statuses=_parse_multi_param(status),
            rag_healths=_parse_multi_param(ragHealth),
        )

    @app.get("/api/projects/{project_id}")
    def api_get_project(project_id: str) -> dict:
        return get_project_by_id(project_id)

    @app.post("/api/projects", status_code=201)
    def api_create_project(
        payload: ProjectUpsertIn, _role: str = Depends(require_admin_role)
    ) -> dict:
        return create_project(payload)

    @app.put("/api/projects/{project_id}")
    def api_update_project(
        project_id: str,
        payload: ProjectUpsertIn,
        _role: str = Depends(require_admin_role),
    ) -> dict:
        return update_project(project_id, payload)

    @app.delete("/api/projects/{project_id}", status_code=204)
    def api_delete_project(
        project_id: str, _role: str = Depends(require_admin_role)
    ) -> Response:
        delete_project(project_id)
        return Response(status_code=204)

    @app.get("/api/excel/template")
    def api_download_template(_role: str = Depends(require_admin_role)) -> Response:
        data = generate_template_bytes()
        return Response(
            content=data,
            media_type=XLSX_MEDIA_TYPE,
            headers={
                "Content-Disposition": 'attachment; filename="PMO_Gantt_Import_Template.xlsx"'
            },
        )

    @app.post("/api/excel/import")
    async def api_import_excel(
        file: UploadFile = File(...),
        updateExisting: str = Form(default="false"),
        _role: str = Depends(require_admin_role),
    ) -> dict:
        content = await file.read()
        if len(content) > MAX_UPLOAD_BYTES:
            raise AppError(
                400,
                "File exceeds the 10 MB size limit. Please upload a smaller .xlsx workbook.",
                "FILE_TOO_LARGE",
            )
        update_flag = updateExisting.strip().lower() in ("true", "1", "yes")
        return import_workbook(content, file.filename or "", update_existing=update_flag)

    @app.get("/api/excel/export")
    def api_export_excel(
        scope: str = Query(default="filtered"),
        search: Optional[str] = Query(default=None),
        fiscalYear: Optional[str] = Query(default=None),
        sbu: Optional[List[str]] = Query(default=None),
        technology: Optional[List[str]] = Query(default=None),
        chargingType: Optional[List[str]] = Query(default=None),
        clientEngagementId: Optional[List[str]] = Query(default=None),
        status: Optional[List[str]] = Query(default=None),
        ragHealth: Optional[List[str]] = Query(default=None),
    ) -> Response:
        if scope.strip().lower() == "all":
            projects = list_projects()["projects"]
            filename = "PMO_Gantt_All_Projects.xlsx"
        else:
            projects = list_projects(
                search=search,
                fiscal_year=fiscalYear,
                sbus=_parse_multi_param(sbu),
                technologies=_parse_multi_param(technology),
                charging_types=_parse_multi_param(chargingType),
                engagement_ids=_parse_multi_param(clientEngagementId),
                statuses=_parse_multi_param(status),
                rag_healths=_parse_multi_param(ragHealth),
            )["projects"]
            filename = "PMO_Gantt_Filtered_Projects.xlsx"

        data = export_workbook_bytes(projects)
        return Response(
            content=data,
            media_type=XLSX_MEDIA_TYPE,
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    static_dir: Path = BASE_DIR / "static"
    if static_dir.exists():
        app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")

        @app.get("/")
        def serve_index() -> FileResponse:
            return FileResponse(str(static_dir / "index.html"))

    return app


app = create_app()
