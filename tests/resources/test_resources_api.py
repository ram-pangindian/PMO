from pathlib import Path

from fastapi.testclient import TestClient

ADMIN = {"X-PMO-Role": "admin"}
VIEWER = {"X-PMO-Role": "viewer"}
SAMPLE_CSV = Path(__file__).resolve().parents[2] / "docs" / "input" / "Report_2026-11-30_2026-12-04.csv"


def _upload_sample(client: TestClient, headers=ADMIN, filename="Report_2026-11-30_2026-12-04.csv"):
    return client.post(
        "/api/resources/import",
        headers=headers,
        files={"file": (filename, SAMPLE_CSV.read_bytes(), "text/csv")},
    )


def test_import_sample_tempo_csv_accuracy_btl_and_epic_exceptions(client: TestClient):
    # AC-1, AC-2, AC-3: 69 columns with duplicate 'Account', 275 rows, 1,335.0 hrs, 35 resources
    res = _upload_sample(client)
    assert res.status_code == 200
    summary = res.json()
    assert summary["importedRows"] == 275
    assert summary["replacedRows"] == 0
    assert summary["totalHours"] == 1335.0
    assert summary["uniqueResources"] == 35
    assert summary["minDate"] == "2026-11-30"
    assert summary["maxDate"] == "2026-12-04"
    assert summary["epicExceptionCount"] == 4
    assert summary["epicExceptionHours"] == 10.0

    # Dashboard verification as Viewer (read-only access)
    dash_res = client.get("/api/resources/dashboard", headers=VIEWER)
    assert dash_res.status_code == 200
    dash = dash_res.json()

    assert dash["totalStoredRows"] == 275
    assert dash["filteredRows"] == 275
    assert dash["activeDateRange"]["weekdays"] == 5
    assert dash["activeDateRange"]["capacityHoursPerPerson"] == 40.0

    kpis = dash["kpis"]
    assert kpis["totalHours"] == 1335.0
    assert kpis["btlRowCount"] == 89
    assert kpis["btlHours"] == 621.25
    assert kpis["projectRowCount"] == 186
    assert kpis["projectHours"] == 713.75
    assert kpis["activeResources"] == 35
    assert kpis["totalCapacityHours"] == 1400.0
    assert kpis["projectUtilizationPercent"] == 51.0
    assert kpis["utilizationBand"] == "under"
    assert kpis["epicExceptionCount"] == 4
    assert kpis["epicExceptionPeople"] == 1
    assert kpis["epicExceptionHours"] == 10.0

    # AC-3: All 4 Epic exceptions on PHAUTODEV-14760 by Vizconde, Jhimwell G
    exceptions = dash["exceptions"]
    assert len(exceptions) == 4
    assert all(ex["issueKey"] == "PHAUTODEV-14760" for ex in exceptions)
    assert all(ex["fullName"] == "Vizconde, Jhimwell G" for ex in exceptions)
    assert round(sum(ex["hours"] for ex in exceptions), 2) == 10.0

    # Utilization band classification check on people list
    assert len(dash["byPerson"]) == 35
    for p in dash["byPerson"]:
        pct = p["projectUtilizationPercent"]
        if pct < 70.0:
            assert p["utilizationBand"] == "under"
        elif pct <= 100.0:
            assert p["utilizationBand"] == "healthy"
        else:
            assert p["utilizationBand"] == "over"

    # Epic Exceptions Only filter & Fiscal Year filter
    exc_only = client.get("/api/resources/dashboard?epicExceptionsOnly=true", headers=VIEWER).json()
    assert exc_only["filteredRows"] == 4
    assert exc_only["kpis"]["totalHours"] == 10.0

    fy27 = client.get("/api/resources/dashboard?fiscalYear=FY27", headers=VIEWER).json()
    assert fy27["filteredRows"] == 275

    fy26 = client.get("/api/resources/dashboard?fiscalYear=FY26", headers=VIEWER).json()
    assert fy26["filteredRows"] == 0


def test_reupload_replaces_overlapping_date_window_and_import_history_management(client: TestClient):
    # AC-4: First upload + second upload of same range must not double-count
    first = _upload_sample(client)
    assert first.status_code == 200
    assert first.json()["replacedRows"] == 0

    second = _upload_sample(client, filename="Report_2026-11-30_2026-12-04_v2.csv")
    assert second.status_code == 200
    assert second.json()["importedRows"] == 275
    assert second.json()["replacedRows"] == 275

    dash = client.get("/api/resources/dashboard", headers=VIEWER).json()
    assert dash["totalStoredRows"] == 275
    assert dash["kpis"]["totalHours"] == 1335.0

    # Import history lists both batches, with activeRows=275 on the latest and 0 on superseded
    hist = client.get("/api/resources/imports", headers=ADMIN).json()["batches"]
    assert len(hist) == 2
    latest_id = second.json()["batchId"]
    assert hist[0]["id"] == latest_id
    assert hist[0]["activeRows"] == 275

    # Delete latest batch -> cascades its 275 worklogs
    del_res = client.delete(f"/api/resources/imports/{latest_id}", headers=ADMIN)
    assert del_res.status_code == 204
    assert client.get("/api/resources/dashboard", headers=VIEWER).json()["totalStoredRows"] == 0

    # Re-upload then Clear All Data
    assert _upload_sample(client).status_code == 200
    clear_res = client.delete("/api/resources/worklogs", headers=ADMIN)
    assert clear_res.status_code == 200
    assert clear_res.json()["deletedRows"] == 275
    assert client.get("/api/resources/imports", headers=ADMIN).json()["batches"] == []


def test_resources_rbac_and_validation_errors(client: TestClient):
    # AC-5: Viewer blocked from mutating endpoints
    assert _upload_sample(client, headers=VIEWER).status_code == 403
    assert client.delete("/api/resources/imports/nonexistent", headers=VIEWER).status_code == 403
    assert client.delete("/api/resources/worklogs", headers=VIEWER).status_code == 403

    # Non-CSV rejected
    bad_ext = client.post(
        "/api/resources/import",
        headers=ADMIN,
        files={"file": ("report.xlsx", b"not a csv", "application/octet-stream")},
    )
    assert bad_ext.status_code == 400

    # Missing required columns rejected
    bad_cols = client.post(
        "/api/resources/import",
        headers=ADMIN,
        files={"file": ("bad.csv", b"ColA,ColB\n1,2\n", "text/csv")},
    )
    assert bad_cols.status_code == 400

    # Invalid row hours / date -> 422 and 0 rows committed
    bad_rows = (
        "Issue Key,Hours,Work date,Username,Full name,Issue Type,Project Key\n"
        "KEY-1,not_a_number,bad-date,user@cgi.com,User One,Task,PHAUTODEV\n"
    ).encode("utf-8")
    bad_val = client.post(
        "/api/resources/import",
        headers=ADMIN,
        files={"file": ("bad_rows.csv", bad_rows, "text/csv")},
    )
    assert bad_val.status_code == 422
    assert client.get("/api/resources/dashboard", headers=VIEWER).json()["totalStoredRows"] == 0
