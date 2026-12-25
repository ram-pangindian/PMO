from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, File, Query, Response, UploadFile

from app.core.auth import require_admin_role
from app.modules.resources import service

router = APIRouter(prefix="/api/resources", tags=["resources"])


@router.get("/dashboard")
def get_resources_dashboard(
    fiscalYear: Optional[str] = Query(default=None),
    startDate: Optional[str] = Query(default=None),
    endDate: Optional[str] = Query(default=None),
    projectKey: Optional[str] = Query(default=None),
    issueType: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    epicLink: Optional[str] = Query(default=None),
    epicExceptionsOnly: bool = Query(default=False),
    includeLeavers: bool = Query(default=False),
) -> dict:
    return service.get_resources_dashboard(
        fiscal_year=fiscalYear,
        start_date=startDate,
        end_date=endDate,
        project_key=projectKey,
        issue_type=issueType,
        search=search,
        epic_link=epicLink,
        epic_exceptions_only=epicExceptionsOnly,
        include_leavers=includeLeavers,
    )


@router.post("/import", dependencies=[Depends(require_admin_role)])
async def import_tempo_csv(file: UploadFile = File(...)) -> dict:
    raw_bytes = await file.read()
    return service.import_csv_worklogs(None, file.filename or "", raw_bytes)


@router.get("/imports")
def list_import_batches() -> dict:
    return {"batches": service.list_import_batches()}


@router.delete("/imports/{batch_id}", status_code=204, dependencies=[Depends(require_admin_role)])
def delete_import_batch(batch_id: str) -> Response:
    service.delete_import_batch(None, batch_id)
    return Response(status_code=204)


@router.delete("/worklogs", dependencies=[Depends(require_admin_role)])
def clear_all_worklogs() -> dict:
    return service.clear_all_worklogs()
