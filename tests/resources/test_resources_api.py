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
    assert kpis["complianceIssueCount"] == 4
    assert kpis["complianceIssuePeople"] == 1
    assert kpis["complianceIssueHours"] == 10.0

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


def test_combined_fiscal_year_and_date_range_filters(client: TestClient):
    # CR-008 AC-1: combined fiscalYear + startDate + endDate + malformed date handling
    assert _upload_sample(client).status_code == 200

    res = client.get(
        "/api/resources/dashboard?fiscalYear=FY27&startDate=2026-12-01&endDate=2026-12-02",
        headers=VIEWER,
    )
    assert res.status_code == 200
    data = res.json()
    assert 0 < data["filteredRows"] < 275
    assert data["activeDateRange"]["minDate"] == "2026-12-01"
    assert data["activeDateRange"]["maxDate"] == "2026-12-02"
    assert data["activeDateRange"]["weekdays"] == 2
    assert data["activeDateRange"]["capacityHoursPerPerson"] == 16.0

    non_overlap = client.get(
        "/api/resources/dashboard?fiscalYear=FY26&startDate=2026-12-01&endDate=2026-12-02",
        headers=VIEWER,
    )
    assert non_overlap.status_code == 200
    empty_data = non_overlap.json()
    assert empty_data["filteredRows"] == 0
    assert empty_data["byPerson"] == []
    assert empty_data["kpis"]["totalHours"] == 0.0
    assert empty_data["kpis"]["complianceIssueCount"] == 0

    single_date = client.get(
        "/api/resources/dashboard?startDate=2026-12-03",
        headers=VIEWER,
    )
    assert single_date.status_code == 200
    assert single_date.json()["filteredRows"] > 0

    bad_date = client.get(
        "/api/resources/dashboard?startDate=[object Object]",
        headers=VIEWER,
    )
    assert bad_date.status_code == 400
    assert bad_date.json()["code"] == "INVALID_DATE"


def test_epic_link_filter_named_and_no_epic_with_combined_filters(client: TestClient):
    # CR-008 AC-3: named Epic and (No Epic) drill-down preserving other active filters
    assert _upload_sample(client).status_code == 200
    base = client.get("/api/resources/dashboard", headers=VIEWER).json()

    named_epics = [e for e in base["byEpic"] if e["epicLink"] != "(No Epic)"]
    assert len(named_epics) > 0
    target_epic = named_epics[0]["epicLink"]

    res_named = client.get(
        "/api/resources/dashboard",
        params={"epicLink": target_epic},
        headers=VIEWER,
    )
    assert res_named.status_code == 200
    named_data = res_named.json()
    assert named_data["filteredRows"] > 0
    assert all(e["epicLink"] == target_epic for e in named_data["byEpic"])
    assert len(named_data["byPerson"]) > 0

    res_no_epic = client.get(
        "/api/resources/dashboard",
        params={"epicLink": "(No Epic)"},
        headers=VIEWER,
    )
    assert res_no_epic.status_code == 200
    no_epic_data = res_no_epic.json()
    assert no_epic_data["filteredRows"] > 0
    assert all(e["epicLink"] == "(No Epic)" for e in no_epic_data["byEpic"])

    res_combined = client.get(
        "/api/resources/dashboard",
        params={
            "fiscalYear": "FY27",
            "startDate": "2026-12-01",
            "endDate": "2026-12-02",
            "epicLink": "(No Epic)",
        },
        headers=VIEWER,
    )
    assert res_combined.status_code == 200
    combined_data = res_combined.json()
    assert combined_data["filteredRows"] <= no_epic_data["filteredRows"]
    assert all(e["epicLink"] == "(No Epic)" for e in combined_data["byEpic"])


def test_period_capacity_consistency_and_logged_day_capacity_under_non_date_filters(client: TestClient):
    # CR-009 AC-1, AC-2, AC-3: Period capacity stays anchored at 40h under non-date filters,
    # same-day entries deduplicate to 1 logged day, and loggedDays stays scoped to the active time period.
    csv_body = (
        "Issue Key,Hours,Work date,Username,Full name,Issue Type,Project Key,Epic Link\n"
        "PROJ-1,4,2026-11-30,katada@cgi.com,Katada Test,Task,PHAUTODEV,Epic-Alpha\n"
        "PROJ-2,4,2026-11-30,katada@cgi.com,Katada Test,Task,PHAUTODEV,Epic-Alpha\n"
        "PROJ-1,8,2026-12-01,katada@cgi.com,Katada Test,Task,PHAUTODEV,Epic-Alpha\n"
        "PROJ-1,8,2026-12-02,katada@cgi.com,Katada Test,Task,PHAUTODEV,Epic-Alpha\n"
        "PROJ-1,8,2026-12-03,katada@cgi.com,Katada Test,Task,PHAUTODEV,Epic-Alpha\n"
        "PROJ-3,8,2026-11-30,fullweek@cgi.com,Full Week,Task,PHAUTODEV,Epic-Alpha\n"
        "PROJ-3,8,2026-12-01,fullweek@cgi.com,Full Week,Task,PHAUTODEV,Epic-Alpha\n"
        "PROJ-3,8,2026-12-02,fullweek@cgi.com,Full Week,Task,PHAUTODEV,Epic-Alpha\n"
        "PROJ-3,8,2026-12-03,fullweek@cgi.com,Full Week,Task,PHAUTODEV,Epic-Alpha\n"
        "BTL-1,8,2026-12-04,fullweek@cgi.com,Full Week,Below The Line,PHAUTODEV,\n"
    ).encode("utf-8")

    up = client.post(
        "/api/resources/import",
        headers=ADMIN,
        files={"file": ("cr009_partial_week.csv", csv_body, "text/csv")},
    )
    assert up.status_code == 200

    by_search = client.get("/api/resources/dashboard", params={"search": "Katada"}, headers=VIEWER).json()
    assert by_search["activeDateRange"]["minDate"] == "2026-11-30"
    assert by_search["activeDateRange"]["maxDate"] == "2026-12-04"
    assert by_search["activeDateRange"]["weekdays"] == 5
    assert by_search["activeDateRange"]["capacityHoursPerPerson"] == 40.0
    assert by_search["kpis"]["totalCapacityHours"] == 40.0
    assert by_search["kpis"]["projectUtilizationPercent"] == 80.0
    assert len(by_search["byPerson"]) == 1
    katada = by_search["byPerson"][0]
    assert katada["loggedDays"] == 4
    assert katada["loggedCapacityHours"] == 32.0
    assert katada["capacityHours"] == 40.0
    assert katada["projectHours"] == 32.0
    assert katada["projectUtilizationPercent"] == 80.0
    assert katada["utilizationBand"] == "healthy"

    for params in (
        {"epicLink": "Epic-Alpha"},
        {"issueType": "Task"},
        {"projectKey": "PHAUTODEV", "epicLink": "Epic-Alpha"},
    ):
        filtered = client.get("/api/resources/dashboard", params=params, headers=VIEWER).json()
        assert filtered["activeDateRange"]["weekdays"] == 5
        assert filtered["activeDateRange"]["capacityHoursPerPerson"] == 40.0
        people_by_user = {p["username"]: p for p in filtered["byPerson"]}
        assert people_by_user["katada@cgi.com"]["loggedDays"] == 4
        assert people_by_user["katada@cgi.com"]["loggedCapacityHours"] == 32.0
        assert people_by_user["katada@cgi.com"]["capacityHours"] == 40.0
        assert people_by_user["katada@cgi.com"]["projectUtilizationPercent"] == 80.0
        assert people_by_user["fullweek@cgi.com"]["loggedDays"] == 5
        assert people_by_user["fullweek@cgi.com"]["loggedCapacityHours"] == 40.0
        assert people_by_user["fullweek@cgi.com"]["capacityHours"] == 40.0
        assert people_by_user["fullweek@cgi.com"]["projectUtilizationPercent"] == 80.0

    no_match = client.get("/api/resources/dashboard", params={"search": "nonexistent-user"}, headers=VIEWER).json()
    assert no_match["filteredRows"] == 0
    assert no_match["byPerson"] == []
    assert no_match["activeDateRange"]["weekdays"] == 5
    assert no_match["activeDateRange"]["capacityHoursPerPerson"] == 40.0


def test_capacity_edge_cases_weekend_zero_weekday_range_and_time_filters(client: TestClient):
    # CR-009 AC-3, AC-4: Weekend worklogs (loggedDays > weekdays), 0-weekday explicit range,
    # explicit date range, and empty Fiscal Year capacity evaluation.
    csv_body = (
        "Issue Key,Hours,Work date,Username,Full name,Issue Type,Project Key,Epic Link\n"
        "PROJ-1,8,2026-11-30,weekend@cgi.com,Weekend Logger,Task,PHAUTODEV,Epic-Beta\n"
        "PROJ-1,8,2026-12-01,weekend@cgi.com,Weekend Logger,Task,PHAUTODEV,Epic-Beta\n"
        "PROJ-1,8,2026-12-02,weekend@cgi.com,Weekend Logger,Task,PHAUTODEV,Epic-Beta\n"
        "PROJ-1,8,2026-12-03,weekend@cgi.com,Weekend Logger,Task,PHAUTODEV,Epic-Beta\n"
        "PROJ-1,8,2026-12-04,weekend@cgi.com,Weekend Logger,Task,PHAUTODEV,Epic-Beta\n"
        "PROJ-1,8,2026-12-05,weekend@cgi.com,Weekend Logger,Task,PHAUTODEV,Epic-Beta\n"
    ).encode("utf-8")

    up = client.post(
        "/api/resources/import",
        headers=ADMIN,
        files={"file": ("cr009_weekend.csv", csv_body, "text/csv")},
    )
    assert up.status_code == 200

    full = client.get("/api/resources/dashboard", headers=VIEWER).json()
    assert full["activeDateRange"]["weekdays"] == 5
    assert full["activeDateRange"]["capacityHoursPerPerson"] == 40.0
    person = full["byPerson"][0]
    assert person["loggedDays"] == 6
    assert person["loggedCapacityHours"] == 48.0
    assert person["capacityHours"] == 40.0
    assert person["projectUtilizationPercent"] == 120.0
    assert person["utilizationBand"] == "over"

    wknd_only = client.get(
        "/api/resources/dashboard",
        params={"startDate": "2026-12-05", "endDate": "2026-12-06"},
        headers=VIEWER,
    ).json()
    assert wknd_only["activeDateRange"]["weekdays"] == 0
    assert wknd_only["activeDateRange"]["capacityHoursPerPerson"] == 0.0
    assert wknd_only["kpis"]["projectUtilizationPercent"] == 0.0
    wknd_person = wknd_only["byPerson"][0]
    assert wknd_person["loggedDays"] == 1
    assert wknd_person["loggedCapacityHours"] == 8.0
    assert wknd_person["capacityHours"] == 0.0
    assert wknd_person["projectUtilizationPercent"] == 0.0

    mid_week = client.get(
        "/api/resources/dashboard",
        params={"startDate": "2026-12-01", "endDate": "2026-12-03"},
        headers=VIEWER,
    ).json()
    assert mid_week["activeDateRange"]["weekdays"] == 3
    assert mid_week["activeDateRange"]["capacityHoursPerPerson"] == 24.0
    assert mid_week["byPerson"][0]["loggedDays"] == 3
    assert mid_week["byPerson"][0]["loggedCapacityHours"] == 24.0

    empty_fy = client.get("/api/resources/dashboard", params={"fiscalYear": "FY26"}, headers=VIEWER).json()
    assert empty_fy["filteredRows"] == 0
    assert empty_fy["activeDateRange"]["weekdays"] == 0
    assert empty_fy["activeDateRange"]["capacityHoursPerPerson"] == 0.0
    assert empty_fy["kpis"]["totalCapacityHours"] == 0.0


def test_cr013_leaver_detection_default_exclusion_and_toggle(client: TestClient):
    # CR-013 AC-1 & AC-2: trailing [X] (case-insensitive, trimmed) leaver detection & toggle
    from app.modules.resources.service import is_leaver_name

    assert is_leaver_name("Jane Doe [X]") is True
    assert is_leaver_name("John Roe [x]   ") is True
    assert is_leaver_name("[X] Prefix Name") is False
    assert is_leaver_name("Mid [X] Name") is False
    assert is_leaver_name("Eve (X)") is False
    assert is_leaver_name("") is False

    csv_body = (
        "Issue Key,Hours,Work date,Username,Full name,Issue Type,Project Key,Epic Link\n"
        "PROJ-1,8,2026-11-30,alex@cgi.com,Alex Tan,Task,PHAUTODEV,Epic-Active\n"
        "PROJ-2,8,2026-11-30,prefix@cgi.com,[X] Prefix Name,Task,PHAUTODEV,Epic-Active\n"
        "PROJ-3,8,2026-11-30,mid@cgi.com,Mid [X] Name,Task,PHAUTODEV,Epic-Active\n"
        "PROJ-4,8,2026-11-30,eve@cgi.com,Eve (X),Task,PHAUTODEV,Epic-Active\n"
        "PROJ-5,8,2026-11-30,jane@cgi.com,Jane Doe [X],Task,PHAUTODEV,Epic-Leaver\n"
        "BTL-1,4,2026-11-30,jane@cgi.com,Jane Doe [X],Below The Line,PHBTL,\n"
        "EPIC-9,2,2026-11-30,jane@cgi.com,Jane Doe [X],Epic,PHAUTODEV,\n"
        "PROJ-6,6,2026-12-01,john@cgi.com,John Roe [x]  ,Task,PHAUTODEV,Epic-Leaver\n"
    ).encode("utf-8")

    up = client.post(
        "/api/resources/import",
        headers=ADMIN,
        files={"file": ("cr013_leavers.csv", csv_body, "text/csv")},
    )
    assert up.status_code == 200

    # Default (includeLeavers=false): excludes Jane Doe [X] and John Roe [x]
    default_dash = client.get("/api/resources/dashboard", headers=VIEWER).json()
    assert default_dash["totalStoredRows"] == 8
    assert default_dash["filteredRows"] == 4
    # Active period only has 2026-11-30 (1 weekday -> 8h capacity per person), NOT leaver's 2026-12-01
    assert default_dash["activeDateRange"]["weekdays"] == 1
    assert default_dash["activeDateRange"]["capacityHoursPerPerson"] == 8.0
    assert default_dash["kpis"]["totalHours"] == 32.0
    assert default_dash["kpis"]["projectHours"] == 32.0
    assert default_dash["kpis"]["btlHours"] == 0.0
    assert default_dash["kpis"]["activeResources"] == 4
    assert default_dash["kpis"]["totalCapacityHours"] == 32.0
    assert default_dash["kpis"]["projectUtilizationPercent"] == 100.0
    assert default_dash["kpis"]["complianceIssueCount"] == 0
    assert default_dash["exceptions"] == []
    active_names = {p["fullName"] for p in default_dash["byPerson"]}
    assert active_names == {"Alex Tan", "[X] Prefix Name", "Mid [X] Name", "Eve (X)"}
    assert {e["epicLink"] for e in default_dash["byEpic"]} == {"Epic-Active"}

    # includeLeavers=true: restores both leavers across KPIs, exceptions, byPerson, byEpic, byProject
    with_leavers = client.get(
        "/api/resources/dashboard",
        params={"includeLeavers": "true"},
        headers=VIEWER,
    ).json()
    assert with_leavers["totalStoredRows"] == 8
    assert with_leavers["filteredRows"] == 8
    assert with_leavers["activeDateRange"]["weekdays"] == 2
    assert with_leavers["activeDateRange"]["capacityHoursPerPerson"] == 16.0
    assert with_leavers["kpis"]["totalHours"] == 52.0
    assert with_leavers["kpis"]["btlHours"] == 4.0
    assert with_leavers["kpis"]["activeResources"] == 6
    assert with_leavers["kpis"]["complianceIssueCount"] == 1
    assert len(with_leavers["exceptions"]) == 1
    assert with_leavers["exceptions"][0]["fullName"] == "Jane Doe [X]"
    assert "Epic-Leaver" in {e["epicLink"] for e in with_leavers["byEpic"]}


def test_cr013_all_leaver_dataset_preserves_total_stored_rows(client: TestClient):
    # CR-013 edge case: all-leaver DB with includeLeavers=false keeps totalStoredRows > 0
    csv_body = (
        "Issue Key,Hours,Work date,Username,Full name,Issue Type,Project Key,Epic Link\n"
        "PROJ-9,8,2026-11-30,only@cgi.com,Only Leaver [X],Task,PHAUTODEV,Epic-X\n"
    ).encode("utf-8")

    up = client.post(
        "/api/resources/import",
        headers=ADMIN,
        files={"file": ("cr013_all_leavers.csv", csv_body, "text/csv")},
    )
    assert up.status_code == 200

    excluded = client.get("/api/resources/dashboard", headers=VIEWER).json()
    assert excluded["totalStoredRows"] == 1
    assert excluded["filteredRows"] == 0
    assert excluded["activeDateRange"]["weekdays"] == 0
    assert excluded["kpis"]["totalHours"] == 0.0
    assert excluded["kpis"]["activeResources"] == 0
    assert excluded["byPerson"] == []

    included = client.get(
        "/api/resources/dashboard",
        params={"includeLeavers": "true"},
        headers=VIEWER,
    ).json()
    assert included["filteredRows"] == 1
    assert included["kpis"]["activeResources"] == 1
    assert included["kpis"]["totalHours"] == 8.0
