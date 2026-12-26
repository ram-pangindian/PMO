import io

import openpyxl
from fastapi.testclient import TestClient

from app.modules.projects.domain import AI_LIFECYCLE_PHASES
from app.modules.projects.excel_service import (
    SHEET_MILESTONES,
    SHEET_PHASES,
    SHEET_PROJECTS,
    SHEET_REFERENCE,
    create_base_workbook,
)

ADMIN = {"X-PMO-Role": "admin"}
VIEWER = {"X-PMO-Role": "viewer"}
XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def wb_to_bytes(wb: openpyxl.Workbook) -> bytes:
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def test_template_download_and_role_enforcement(client: TestClient):
    # AC-10, AC-11 + CR-006 AC-1 (clean switch to /api/projects/excel/*)
    assert client.get("/api/excel/template", headers=ADMIN).status_code == 404
    assert client.get("/api/projects/excel/template", headers=VIEWER).status_code == 403

    res = client.get("/api/projects/excel/template", headers=ADMIN)
    assert res.status_code == 200
    assert XLSX_MIME in res.headers["content-type"]

    wb = openpyxl.load_workbook(io.BytesIO(res.content))
    assert wb.sheetnames == [SHEET_PROJECTS, SHEET_PHASES, SHEET_MILESTONES, SHEET_REFERENCE]


def test_valid_import_deduplication_and_auto_phases(client: TestClient):
    # AC-11
    wb = create_base_workbook()
    ws_p = wb[SHEET_PROJECTS]
    ws_ph = wb[SHEET_PHASES]
    ws_ms = wb[SHEET_MILESTONES]

    ws_p.append(
        [
            "IMP-AI-01",
            "Copilot Assistant",
            "AI",
            "R&D",
            "  Apex Global ",
            "SHI",
            "Grace Hopper",
            "In Progress",
            "Green",
            "2026-10-01",
            "2027-03-31",
            "2026-10-02",
            "",
            35,
            "Auto AI phases expected",
        ]
    )
    ws_p.append(
        [
            "IMP-WEB-02",
            "Client Portal",
            "Web",
            "CBPS",
            "apex global",
            "Chargeback",
            "Ada Lovelace",
            "In Progress",
            "Amber",
            "2026-11-01",
            "2027-02-28",
            "",
            "",
            50,
            "",
        ]
    )
    ws_ph.append(
        [
            "IMP-WEB-02",
            0,
            "Custom Build",
            "2026-11-01",
            "2027-02-28",
            "",
            "",
            50,
            "In Progress",
        ]
    )
    ws_ms.append(["IMP-WEB-02", "Go-Live", "2027-02-25", "", "No"])

    # Viewer blocked from importing
    v_res = client.post(
        "/api/projects/excel/import",
        headers=VIEWER,
        files={"file": ("import.xlsx", wb_to_bytes(wb), XLSX_MIME)},
    )
    assert v_res.status_code == 403

    res = client.post(
        "/api/projects/excel/import",
        headers=ADMIN,
        files={"file": ("import.xlsx", wb_to_bytes(wb), XLSX_MIME)},
    )
    assert res.status_code == 200
    assert res.json() == {"created": 2, "updated": 0, "engagementsCreated": 1}

    projects = client.get("/api/projects", headers=VIEWER).json()["projects"]
    assert len(projects) == 2
    ai_proj = next(p for p in projects if p["projectCode"] == "IMP-AI-01")
    assert [ph["name"] for ph in ai_proj["phases"]] == list(AI_LIFECYCLE_PHASES)
    web_proj = next(p for p in projects if p["projectCode"] == "IMP-WEB-02")
    assert len(web_proj["phases"]) == 1
    assert len(web_proj["milestones"]) == 1


def test_all_or_nothing_validation_and_update_existing_toggle(client: TestClient):
    # AC-12: non-xlsx rejected
    bad_ext = client.post(
        "/api/projects/excel/import",
        headers=ADMIN,
        files={"file": ("data.csv", b"a,b,c", "text/csv")},
    )
    assert bad_ext.status_code == 400

    # Mixed valid + invalid row -> 422 and 0 rows committed
    wb_err = create_base_workbook()
    ws_p = wb_err[SHEET_PROJECTS]
    ws_p.append(
        [
            "GOOD-01",
            "Valid Row",
            "Web",
            "CBPS",
            "Clean Corp",
            "TBD",
            "Owner",
            "Not Started",
            "Green",
            "2026-10-01",
            "2026-12-31",
            "",
            "",
            0,
            "",
        ]
    )
    ws_p.append(
        [
            "BAD-02",
            "Invalid Row",
            "UnknownTech",
            "InvalidSBU",
            "Clean Corp",
            "TBD",
            "Owner",
            "Not Started",
            "Green",
            "2027-05-01",
            "2027-01-01",
            "",
            "",
            120,
            "",
        ]
    )
    err_res = client.post(
        "/api/projects/excel/import",
        headers=ADMIN,
        files={"file": ("bad.xlsx", wb_to_bytes(wb_err), XLSX_MIME)},
    )
    assert err_res.status_code == 422
    assert len(err_res.json()["errors"]) >= 3
    assert client.get("/api/projects", headers=VIEWER).json()["totalCount"] == 0

    # Now import a valid project, then test duplicate rejection vs updateExisting=true
    wb_ok = create_base_workbook()
    wb_ok[SHEET_PROJECTS].append(
        [
            "UPD-01",
            "Version 1",
            "Web",
            "CBPS",
            "Repeat Co",
            "SHI",
            "PM 1",
            "Not Started",
            "Green",
            "2026-10-01",
            "2026-12-31",
            "",
            "",
            10,
            "",
        ]
    )
    assert (
        client.post(
            "/api/projects/excel/import",
            headers=ADMIN,
            files={"file": ("v1.xlsx", wb_to_bytes(wb_ok), XLSX_MIME)},
        ).status_code
        == 200
    )

    wb_v2 = create_base_workbook()
    wb_v2[SHEET_PROJECTS].append(
        [
            "UPD-01",
            "Version 2 Updated",
            "Web",
            "CBPS",
            "Repeat Co",
            "SHI",
            "PM 1",
            "Completed",
            "Green",
            "2026-10-01",
            "2026-12-31",
            "2026-10-01",
            "2026-12-20",
            100,
            "Done",
        ]
    )
    wb_v2[SHEET_PHASES].append(
        [
            "UPD-01",
            0,
            "Delivery",
            "2026-10-01",
            "2026-12-31",
            "2026-10-01",
            "2026-12-20",
            100,
            "Completed",
        ]
    )

    # Default updateExisting=false -> blocked with 422
    blocked = client.post(
        "/api/projects/excel/import",
        headers=ADMIN,
        files={"file": ("v2.xlsx", wb_to_bytes(wb_v2), XLSX_MIME)},
        data={"updateExisting": "false"},
    )
    assert blocked.status_code == 422

    # updateExisting=true -> updates cleanly and rolls up phase % (100%)
    allowed = client.post(
        "/api/projects/excel/import",
        headers=ADMIN,
        files={"file": ("v2.xlsx", wb_to_bytes(wb_v2), XLSX_MIME)},
        data={"updateExisting": "true"},
    )
    assert allowed.status_code == 200
    assert allowed.json()["updated"] == 1
    proj = client.get("/api/projects", headers=VIEWER).json()["projects"][0]
    assert proj["projectName"] == "Version 2 Updated"
    assert proj["progressPercent"] == 100


def test_export_filtered_all_and_empty(client: TestClient):
    # AC-13: Empty export returns 400 EMPTY_EXPORT
    empty_res = client.get("/api/projects/excel/export?scope=all", headers=VIEWER)
    assert empty_res.status_code == 400
    assert empty_res.json()["code"] == "EMPTY_EXPORT"

    # Seed 2 projects in different SBUs
    client.post(
        "/api/projects",
        headers=ADMIN,
        json={
            "projectCode": "EXP-01",
            "projectName": "CBPS Project",
            "technology": "Web",
            "sbu": "CBPS",
            "clientEngagementName": "Client X",
            "chargingType": "Chargeback",
            "projectOwner": "PM X",
            "status": "In Progress",
            "ragHealth": "Green",
            "plannedStartDate": "2026-10-01",
            "plannedEndDate": "2027-03-31",
            "progressPercent": 40,
        },
    )
    client.post(
        "/api/projects",
        headers=ADMIN,
        json={
            "projectCode": "EXP-02",
            "projectName": "GBS Project",
            "technology": "AI",
            "sbu": "GBS",
            "clientEngagementName": "Client Y",
            "chargingType": "SHI",
            "projectOwner": "PM Y",
            "status": "Not Started",
            "ragHealth": "Amber",
            "plannedStartDate": "2027-01-01",
            "plannedEndDate": "2027-06-30",
            "progressPercent": 0,
        },
    )

    # Viewer can export filtered view
    filt = client.get("/api/projects/excel/export?scope=filtered&sbu=CBPS", headers=VIEWER)
    assert filt.status_code == 200
    wb_filt = openpyxl.load_workbook(io.BytesIO(filt.content))
    rows_filt = list(wb_filt[SHEET_PROJECTS].iter_rows(min_row=2, values_only=True))
    assert len(rows_filt) == 1
    assert rows_filt[0][0] == "EXP-01"

    # Export All returns both
    all_res = client.get("/api/projects/excel/export?scope=all", headers=VIEWER)
    assert all_res.status_code == 200
    wb_all = openpyxl.load_workbook(io.BytesIO(all_res.content))
    rows_all = list(wb_all[SHEET_PROJECTS].iter_rows(min_row=2, values_only=True))
    assert len(rows_all) == 2


def test_cancelled_status_excel_template_import_and_export(client: TestClient):
    # CR-011 AC-6: "Cancelled" included in template Reference sheet, importable, and exportable
    tpl_res = client.get("/api/projects/excel/template", headers=ADMIN)
    assert tpl_res.status_code == 200
    tpl_wb = openpyxl.load_workbook(io.BytesIO(tpl_res.content))
    ref_statuses = [
        cell.value for cell in tpl_wb[SHEET_REFERENCE]["D"] if cell.value is not None
    ]
    assert "Cancelled" in ref_statuses

    wb = create_base_workbook()
    wb[SHEET_PROJECTS].append(
        [
            "IMP-CAN-01",
            "Cancelled Excel Project",
            "Web",
            "CBPS",
            "Excel Client",
            "Chargeback",
            "PM Excel",
            "Cancelled",
            "Amber",
            "2026-10-01",
            "2027-01-31",
            "",
            "",
            0,
            "Terminated scope",
        ]
    )
    wb[SHEET_PHASES].append(
        [
            "IMP-CAN-01",
            0,
            "Initiation",
            "2026-10-01",
            "2027-01-31",
            "",
            "",
            0,
            "Cancelled",
        ]
    )

    imp = client.post(
        "/api/projects/excel/import",
        headers=ADMIN,
        files={"file": ("cancelled.xlsx", wb_to_bytes(wb), XLSX_MIME)},
    )
    assert imp.status_code == 200
    assert imp.json()["created"] == 1

    projects = client.get("/api/projects?status=Cancelled", headers=VIEWER).json()["projects"]
    assert len(projects) == 1
    assert projects[0]["status"] == "Cancelled"
    assert projects[0]["phases"][0]["status"] == "Cancelled"

    exp = client.get("/api/projects/excel/export?scope=filtered&status=Cancelled", headers=VIEWER)
    assert exp.status_code == 200
    exp_wb = openpyxl.load_workbook(io.BytesIO(exp.content))
    p_rows = list(exp_wb[SHEET_PROJECTS].iter_rows(min_row=2, values_only=True))
    ph_rows = list(exp_wb[SHEET_PHASES].iter_rows(min_row=2, values_only=True))
    assert len(p_rows) == 1
    assert p_rows[0][7] == "Cancelled"
    assert ph_rows[0][8] == "Cancelled"


def test_cr012_excel_import_remarks_limit_cancelled_lock_and_status_history(client: TestClient):
    # CR-012 AC-2, AC-3, AC-4 via Excel import
    # 1. Remarks > 1000 chars rejected with 422 and zero rows committed
    wb_long = create_base_workbook()
    wb_long[SHEET_PROJECTS].append(
        [
            "IMP-REM-BAD",
            "Too Long Remarks",
            "Web",
            "CBPS",
            "Excel Client",
            "Chargeback",
            "PM Excel",
            "Not Started",
            "Green",
            "2026-10-01",
            "2027-01-31",
            "",
            "",
            0,
            "r" * 1001,
        ]
    )
    long_res = client.post(
        "/api/projects/excel/import",
        headers=ADMIN,
        files={"file": ("long_remarks.xlsx", wb_to_bytes(wb_long), XLSX_MIME)},
    )
    assert long_res.status_code == 422
    assert any(e["field"] == "Remarks / Notes" for e in long_res.json()["errors"])
    assert client.get("/api/projects", headers=VIEWER).json()["totalCount"] == 0

    # 2. Import creates active project + cancelled project -> both log initial status history
    wb_init = create_base_workbook()
    wb_init[SHEET_PROJECTS].append(
        [
            "IMP-HIST-ACT",
            "Active Excel Project",
            "Web",
            "CBPS",
            "Excel Client",
            "Chargeback",
            "PM Excel",
            "Not Started",
            "Green",
            "2026-10-01",
            "2027-01-31",
            "",
            "",
            0,
            "Initial",
        ]
    )
    wb_init[SHEET_PROJECTS].append(
        [
            "IMP-HIST-CAN",
            "Cancelled Excel Project",
            "Web",
            "CBPS",
            "Excel Client",
            "Chargeback",
            "PM Excel",
            "Cancelled",
            "Amber",
            "2026-10-01",
            "2027-01-31",
            "",
            "",
            0,
            "Cancelled upfront",
        ]
    )
    assert (
        client.post(
            "/api/projects/excel/import",
            headers=ADMIN,
            files={"file": ("init.xlsx", wb_to_bytes(wb_init), XLSX_MIME)},
        ).status_code
        == 200
    )

    projects = client.get("/api/projects", headers=VIEWER).json()["projects"]
    act_proj = next(p for p in projects if p["projectCode"] == "IMP-HIST-ACT")
    act_hist = client.get(f"/api/projects/{act_proj['id']}/status-history", headers=VIEWER).json()["history"]
    assert len(act_hist) == 1
    assert act_hist[0]["fromStatus"] is None
    assert act_hist[0]["toStatus"] == "Not Started"

    # 3. Updating Cancelled project via Excel import with updateExisting=true is blocked (422)
    wb_can_upd = create_base_workbook()
    wb_can_upd[SHEET_PROJECTS].append(
        [
            "IMP-HIST-CAN",
            "Attempted Overwrite Cancelled",
            "Web",
            "CBPS",
            "Excel Client",
            "Chargeback",
            "PM Excel",
            "In Progress",
            "Green",
            "2026-10-01",
            "2027-01-31",
            "",
            "",
            50,
            "Should fail",
        ]
    )
    can_upd_res = client.post(
        "/api/projects/excel/import",
        headers=ADMIN,
        files={"file": ("can_upd.xlsx", wb_to_bytes(wb_can_upd), XLSX_MIME)},
        data={"updateExisting": "true"},
    )
    assert can_upd_res.status_code == 422
    assert any("Cancelled" in e["message"] for e in can_upd_res.json()["errors"])

    # 4. Updating active project with same status logs NO duplicate; changing status logs 1 transition
    wb_same = create_base_workbook()
    wb_same[SHEET_PROJECTS].append(
        [
            "IMP-HIST-ACT",
            "Active Excel Project v2",
            "Web",
            "CBPS",
            "Excel Client",
            "Chargeback",
            "PM Excel",
            "Not Started",
            "Green",
            "2026-10-01",
            "2027-01-31",
            "",
            "",
            10,
            "Same status",
        ]
    )
    assert (
        client.post(
            "/api/projects/excel/import",
            headers=ADMIN,
            files={"file": ("same.xlsx", wb_to_bytes(wb_same), XLSX_MIME)},
            data={"updateExisting": "true"},
        ).status_code
        == 200
    )
    assert len(client.get(f"/api/projects/{act_proj['id']}/status-history", headers=VIEWER).json()["history"]) == 1

    wb_chg = create_base_workbook()
    wb_chg[SHEET_PROJECTS].append(
        [
            "IMP-HIST-ACT",
            "Active Excel Project v3",
            "Web",
            "CBPS",
            "Excel Client",
            "Chargeback",
            "PM Excel",
            "In Progress",
            "Green",
            "2026-10-01",
            "2027-01-31",
            "",
            "",
            40,
            "Status changed",
        ]
    )
    assert (
        client.post(
            "/api/projects/excel/import",
            headers=ADMIN,
            files={"file": ("chg.xlsx", wb_to_bytes(wb_chg), XLSX_MIME)},
            data={"updateExisting": "true"},
        ).status_code
        == 200
    )
    hist_after = client.get(f"/api/projects/{act_proj['id']}/status-history", headers=VIEWER).json()["history"]
    assert len(hist_after) == 2
    assert hist_after[0]["fromStatus"] == "Not Started"
    assert hist_after[0]["toStatus"] == "In Progress"


def test_cr014_export_focused_project_by_id(client: TestClient):
    # CR-014 FR-5 & AC-6: filtered export with projectId exports strictly that 1 focused project
    p1 = client.post(
        "/api/projects",
        headers=ADMIN,
        json={
            "projectCode": "EXP-FOC-01",
            "projectName": "CBPS FY27 Project",
            "technology": "Web",
            "sbu": "CBPS",
            "clientEngagementName": "Focus Co",
            "chargingType": "Chargeback",
            "projectOwner": "PM 1",
            "status": "In Progress",
            "ragHealth": "Green",
            "plannedStartDate": "2026-10-01",
            "plannedEndDate": "2027-03-31",
        },
    ).json()
    p2 = client.post(
        "/api/projects",
        headers=ADMIN,
        json={
            "projectCode": "EXP-FOC-02",
            "projectName": "GBS FY28 Project",
            "technology": "AI",
            "sbu": "GBS",
            "clientEngagementName": "Focus Co",
            "chargingType": "SHI",
            "projectOwner": "PM 2",
            "status": "Not Started",
            "ragHealth": "Amber",
            "plannedStartDate": "2027-10-15",
            "plannedEndDate": "2028-04-30",
        },
    ).json()

    # Filtered export with projectId bypasses conflicting sbu/fiscalYear params
    foc_res = client.get(
        f"/api/projects/excel/export?scope=filtered&projectId={p2['id']}&sbu=CBPS&fiscalYear=FY27",
        headers=VIEWER,
    )
    assert foc_res.status_code == 200
    wb_foc = openpyxl.load_workbook(io.BytesIO(foc_res.content))
    rows_foc = list(wb_foc[SHEET_PROJECTS].iter_rows(min_row=2, values_only=True))
    assert len(rows_foc) == 1
    assert rows_foc[0][0] == "EXP-FOC-02"

    # scope=all ignores projectId and exports all projects
    all_res = client.get(
        f"/api/projects/excel/export?scope=all&projectId={p2['id']}",
        headers=VIEWER,
    )
    assert all_res.status_code == 200
    wb_all = openpyxl.load_workbook(io.BytesIO(all_res.content))
    rows_all = list(wb_all[SHEET_PROJECTS].iter_rows(min_row=2, values_only=True))
    assert len(rows_all) == 2

    # Non-existent projectId returns 400 EMPTY_EXPORT
    miss_res = client.get(
        "/api/projects/excel/export?scope=filtered&projectId=non-existent-id",
        headers=VIEWER,
    )
    assert miss_res.status_code == 400
    assert miss_res.json()["code"] == "EMPTY_EXPORT"
