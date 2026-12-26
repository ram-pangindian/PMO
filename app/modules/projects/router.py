from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, Query, Response, UploadFile
from fastapi.responses import JSONResponse

from app.core.auth import require_admin_role
from app.core.config import MAX_UPLOAD_BYTES
from app.core.errors import AppError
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
from .excel_service import (
    export_workbook_bytes,
    generate_template_bytes,
    import_workbook,
)
from .schemas import EngagementIn, ProjectUpsertIn
from .service import (
    create_or_get_engagement,
    create_project,
    delete_project,
    get_project_by_id,
    get_project_status_history,
    list_engagements,
    list_projects,
    reopen_project,
    update_project,
)

XLSX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

router = APIRouter()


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


@router.get("/api/meta")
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


@router.get("/api/engagements")
def api_list_engagements() -> list:
    return list_engagements()


@router.post("/api/engagements")
def api_create_engagement(
    payload: EngagementIn, _role: str = Depends(require_admin_role)
) -> JSONResponse:
    eng, created = create_or_get_engagement(payload.name)
    return JSONResponse(status_code=201 if created else 200, content=eng)


@router.get("/api/projects")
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


@router.get("/api/projects/{project_id}")
def api_get_project(project_id: str) -> dict:
    return get_project_by_id(project_id)


@router.post("/api/projects", status_code=201)
def api_create_project(
    payload: ProjectUpsertIn, _role: str = Depends(require_admin_role)
) -> dict:
    return create_project(payload)


@router.put("/api/projects/{project_id}")
def api_update_project(
    project_id: str,
    payload: ProjectUpsertIn,
    _role: str = Depends(require_admin_role),
) -> dict:
    return update_project(project_id, payload)


@router.delete("/api/projects/{project_id}", status_code=204)
def api_delete_project(
    project_id: str, _role: str = Depends(require_admin_role)
) -> Response:
    delete_project(project_id)
    return Response(status_code=204)


@router.post("/api/projects/{project_id}/reopen")
def api_reopen_project(
    project_id: str, _role: str = Depends(require_admin_role)
) -> dict:
    return reopen_project(project_id)


@router.get("/api/projects/{project_id}/status-history")
def api_get_project_status_history(project_id: str) -> dict:
    return get_project_status_history(project_id)


@router.get("/api/projects/excel/template")
def api_download_template(_role: str = Depends(require_admin_role)) -> Response:
    data = generate_template_bytes()
    return Response(
        content=data,
        media_type=XLSX_MEDIA_TYPE,
        headers={
            "Content-Disposition": 'attachment; filename="PMO_Gantt_Import_Template.xlsx"'
        },
    )


@router.post("/api/projects/excel/import")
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


@router.get("/api/projects/excel/export")
def api_export_excel(
    scope: str = Query(default="filtered"),
    projectId: Optional[str] = Query(default=None),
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
    elif projectId and projectId.strip():
        projects = list_projects(project_id=projectId.strip())["projects"]
        filename = "PMO_Gantt_Filtered_Projects.xlsx"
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
