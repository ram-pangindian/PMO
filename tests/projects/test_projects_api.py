from fastapi.testclient import TestClient

from app.modules.projects.domain import AI_LIFECYCLE_PHASES, STANDARD_SDLC_PHASES

ADMIN = {"X-PMO-Role": "admin"}
VIEWER = {"X-PMO-Role": "viewer"}


def test_create_standard_sdlc_and_ai_projects(client: TestClient):
    # AC-1: Standard SDLC
    res_web = client.post(
        "/api/projects",
        headers=ADMIN,
        json={
            "projectCode": "PRJ-WEB-01",
            "projectName": "Customer Portal",
            "technology": "Web",
            "sbu": "CBPS",
            "clientEngagementName": "Acme Corp",
            "chargingType": "Chargeback",
            "projectOwner": "Ada Lovelace",
            "status": "In Progress",
            "ragHealth": "Green",
            "plannedStartDate": "2026-10-01",
            "plannedEndDate": "2027-03-31",
            "progressPercent": 30,
        },
    )
    assert res_web.status_code == 201
    body = res_web.json()
    assert [p["name"] for p in body["phases"]] == list(STANDARD_SDLC_PHASES)
    assert body["clientEngagement"]["name"] == "Acme Corp"

    # AC-2: AI Lifecycle
    res_ai = client.post(
        "/api/projects",
        headers=ADMIN,
        json={
            "projectCode": "PRJ-AI-01",
            "projectName": "Demand Forecasting Model",
            "technology": "AI",
            "sbu": "R&D",
            "clientEngagementName": "Beta Labs",
            "chargingType": "SHI",
            "projectOwner": "Alan Turing",
            "status": "Not Started",
            "ragHealth": "Amber",
            "plannedStartDate": "2026-11-01",
            "plannedEndDate": "2027-06-30",
            "progressPercent": 0,
        },
    )
    assert res_ai.status_code == 201
    assert [p["name"] for p in res_ai.json()["phases"]] == list(AI_LIFECYCLE_PHASES)


def test_customize_phases_milestones_and_auto_expand_parent(client: TestClient):
    # AC-3
    created = client.post(
        "/api/projects",
        headers=ADMIN,
        json={
            "projectCode": "PRJ-RPA-01",
            "projectName": "Invoice Bot",
            "technology": "RPA",
            "sbu": "GBS",
            "clientEngagementName": "Gamma LLC",
            "chargingType": "SCR",
            "projectOwner": "Grace Hopper",
            "status": "In Progress",
            "ragHealth": "Green",
            "plannedStartDate": "2026-11-01",
            "plannedEndDate": "2027-02-28",
            "progressPercent": 40,
        },
    ).json()

    updated = client.put(
        f"/api/projects/{created['id']}",
        headers=ADMIN,
        json={
            "projectCode": "PRJ-RPA-01",
            "projectName": "Invoice Bot v2",
            "technology": "RPA",
            "sbu": "GBS",
            "clientEngagementId": created["clientEngagementId"],
            "chargingType": "SCR",
            "projectOwner": "Grace Hopper",
            "status": "In Progress",
            "ragHealth": "Amber",
            "plannedStartDate": "2026-11-01",
            "plannedEndDate": "2027-02-28",
            "actualStartDate": "2026-11-02",
            "progressPercent": 55,
            "phases": [
                {
                    "name": "Custom Discovery",
                    "sortOrder": 0,
                    "plannedStartDate": "2026-10-15",
                    "plannedEndDate": "2026-11-30",
                    "actualStartDate": "2026-10-16",
                    "actualEndDate": "2026-11-29",
                    "progressPercent": 100,
                    "status": "Completed",
                },
                {
                    "name": "Extended Rollout",
                    "sortOrder": 1,
                    "plannedStartDate": "2026-12-01",
                    "plannedEndDate": "2027-04-15",
                    "progressPercent": 20,
                    "status": "In Progress",
                },
            ],
            "milestones": [
                {
                    "name": "UAT Sign-Off",
                    "targetDate": "2027-03-15",
                    "isCompleted": False,
                }
            ],
        },
    )
    assert updated.status_code == 200
    body = updated.json()
    assert body["plannedStartDate"] == "2026-10-15"
    assert body["plannedEndDate"] == "2027-04-15"
    assert body["progressPercent"] == 60  # (100 + 20) / 2 auto-calculated
    assert len(body["phases"]) == 2
    assert len(body["milestones"]) == 1
    assert body["milestones"][0]["name"] == "UAT Sign-Off"


def test_auto_calculated_progress_rollup_and_zero_phases(client: TestClient):
    # CR-002 AC-2, AC-3: server ignores client-sent progressPercent and rolls up from phases
    created = client.post(
        "/api/projects",
        headers=ADMIN,
        json={
            "projectCode": "PRJ-PROG-01",
            "projectName": "Progress Rollup Test",
            "technology": "Web",
            "sbu": "CBPS",
            "clientEngagementName": "Acme Corp",
            "chargingType": "Chargeback",
            "projectOwner": "PM",
            "status": "In Progress",
            "ragHealth": "Green",
            "plannedStartDate": "2026-10-01",
            "plannedEndDate": "2027-03-31",
            "progressPercent": 99,
            "phases": [
                {
                    "name": "Phase 1",
                    "sortOrder": 0,
                    "plannedStartDate": "2026-10-01",
                    "plannedEndDate": "2026-11-30",
                    "progressPercent": 100,
                    "status": "Completed",
                },
                {
                    "name": "Phase 2",
                    "sortOrder": 1,
                    "plannedStartDate": "2026-12-01",
                    "plannedEndDate": "2027-01-31",
                    "progressPercent": 50,
                    "status": "In Progress",
                },
                {
                    "name": "Phase 3",
                    "sortOrder": 2,
                    "plannedStartDate": "2027-02-01",
                    "plannedEndDate": "2027-03-31",
                    "progressPercent": 0,
                    "status": "Not Started",
                },
            ],
        },
    )
    assert created.status_code == 201
    proj = created.json()
    assert proj["progressPercent"] == 50  # (100 + 50 + 0) / 3

    # Removing all phases sets progressPercent to 0
    zero_res = client.put(
        f"/api/projects/{proj['id']}",
        headers=ADMIN,
        json={
            "projectCode": "PRJ-PROG-01",
            "projectName": "Progress Rollup Test",
            "technology": "Web",
            "sbu": "CBPS",
            "clientEngagementId": proj["clientEngagementId"],
            "chargingType": "Chargeback",
            "projectOwner": "PM",
            "status": "Not Started",
            "ragHealth": "Green",
            "plannedStartDate": "2026-10-01",
            "plannedEndDate": "2027-03-31",
            "phases": [],
        },
    )
    assert zero_res.status_code == 200
    assert zero_res.json()["progressPercent"] == 0


def test_inline_engagement_deduplication(client: TestClient):
    # AC-4
    r1 = client.post("/api/engagements", headers=ADMIN, json={"name": "  Acme Corp  "})
    assert r1.status_code == 201
    assert r1.json()["name"] == "Acme Corp"

    r2 = client.post("/api/engagements", headers=ADMIN, json={"name": "acme corp"})
    assert r2.status_code == 200
    assert r2.json()["id"] == r1.json()["id"]

    lst = client.get("/api/engagements", headers=VIEWER)
    assert lst.status_code == 200
    assert len(lst.json()) == 1


def test_cross_fy_filtering_multi_select_and_total_count(client: TestClient):
    # AC-6, AC-7
    client.post(
        "/api/projects",
        headers=ADMIN,
        json={
            "projectCode": "PRJ-CROSS-01",
            "projectName": "Cross FY Migration",
            "technology": "App",
            "sbu": "CBPS",
            "clientEngagementName": "Delta Bank",
            "chargingType": "Chargeback",
            "projectOwner": "Linus Torvalds",
            "status": "In Progress",
            "ragHealth": "Green",
            "plannedStartDate": "2026-09-15",
            "plannedEndDate": "2026-11-15",
            "progressPercent": 50,
        },
    )
    client.post(
        "/api/projects",
        headers=ADMIN,
        json={
            "projectCode": "PRJ-FY27-02",
            "projectName": "FY27 Only",
            "technology": "AI",
            "sbu": "EUSS",
            "clientEngagementName": "Epsilon Energy",
            "chargingType": "TBD",
            "projectOwner": "Margaret Hamilton",
            "status": "At Risk",
            "ragHealth": "Red",
            "plannedStartDate": "2027-01-10",
            "plannedEndDate": "2027-06-30",
            "progressPercent": 10,
        },
    )

    fy26 = client.get("/api/projects?fiscalYear=FY26", headers=VIEWER).json()
    assert fy26["totalCount"] == 2
    assert [p["projectCode"] for p in fy26["projects"]] == ["PRJ-CROSS-01"]

    fy27 = client.get("/api/projects?fiscalYear=FY27", headers=VIEWER).json()
    assert fy27["totalCount"] == 2
    assert len(fy27["projects"]) == 2

    # Comma-separated & repeated multi-select params
    multi = client.get("/api/projects?sbu=CBPS,EUSS&ragHealth=Red", headers=VIEWER).json()
    assert [p["projectCode"] for p in multi["projects"]] == ["PRJ-FY27-02"]

    search = client.get("/api/projects?search=Delta", headers=VIEWER).json()
    assert len(search["projects"]) == 1


def test_validation_and_role_enforcement(client: TestClient):
    # AC-8 & AC-10
    assert client.post("/api/projects", headers=VIEWER, json={}).status_code == 403
    assert client.post("/api/engagements", headers=VIEWER, json={"name": "X"}).status_code == 403

    bad_dates = client.post(
        "/api/projects",
        headers=ADMIN,
        json={
            "projectCode": "BAD-01",
            "projectName": "Bad Dates",
            "technology": "Web",
            "sbu": "CAMS",
            "clientEngagementName": "Client A",
            "chargingType": "TBD",
            "projectOwner": "Owner",
            "status": "Not Started",
            "ragHealth": "Green",
            "plannedStartDate": "2027-05-01",
            "plannedEndDate": "2027-04-01",
            "progressPercent": 0,
        },
    )
    assert bad_dates.status_code == 400

    first = client.post(
        "/api/projects",
        headers=ADMIN,
        json={
            "projectCode": "DUP-01",
            "projectName": "Original",
            "technology": "Others",
            "sbu": "WTPS",
            "clientEngagementName": "Client A",
            "chargingType": "TBD",
            "projectOwner": "Owner",
            "status": "Not Started",
            "ragHealth": "Green",
            "plannedStartDate": "2026-10-01",
            "plannedEndDate": "2026-12-31",
            "progressPercent": 0,
        },
    )
    assert first.status_code == 201
    pid = first.json()["id"]

    dup = client.post(
        "/api/projects",
        headers=ADMIN,
        json={
            "projectCode": "DUP-01",
            "projectName": "Duplicate",
            "technology": "Web",
            "sbu": "WTPS",
            "clientEngagementName": "Client A",
            "chargingType": "TBD",
            "projectOwner": "Owner",
            "status": "Not Started",
            "ragHealth": "Green",
            "plannedStartDate": "2026-10-01",
            "plannedEndDate": "2026-12-31",
            "progressPercent": 0,
        },
    )
    assert dup.status_code == 409

    assert client.delete(f"/api/projects/{pid}", headers=VIEWER).status_code == 403
    assert client.delete(f"/api/projects/{pid}", headers=ADMIN).status_code == 204
    assert client.get("/api/projects", headers=VIEWER).json()["totalCount"] == 0


def test_frontend_static_and_meta_endpoints(client: TestClient):
    meta = client.get("/api/meta", headers=VIEWER)
    assert meta.status_code == 200
    assert "AI" in meta.json()["technologies"]
    assert "CBPS" in meta.json()["sbus"]
    assert "Chargeback" in meta.json()["chargingTypes"]

    index_res = client.get("/")
    assert index_res.status_code == 200
    assert "PMO Platform" in index_res.text
    assert "no-cache" in index_res.headers.get("cache-control", "")


def test_reject_non_integer_and_out_of_range_phase_progress(client: TestClient):
    # CR-003 AC-4: decimals like 1.3 and out-of-range values (-5, 105) return 400
    for invalid_pct in (1.3, -5, 105):
        res = client.post(
            "/api/projects",
            headers=ADMIN,
            json={
                "projectCode": f"PCT-{str(invalid_pct).replace('.', '_')}",
                "projectName": "Invalid Phase Progress",
                "technology": "Web",
                "sbu": "CBPS",
                "clientEngagementName": "Acme Corp",
                "chargingType": "Chargeback",
                "projectOwner": "PM",
                "status": "In Progress",
                "ragHealth": "Green",
                "plannedStartDate": "2026-10-01",
                "plannedEndDate": "2027-03-31",
                "phases": [
                    {
                        "name": "Phase 1",
                        "sortOrder": 0,
                        "plannedStartDate": "2026-10-01",
                        "plannedEndDate": "2027-03-31",
                        "progressPercent": invalid_pct,
                        "status": "In Progress",
                    }
                ],
            },
        )
        assert res.status_code == 400




def test_cancelled_project_status_crud_meta_and_filtering(client: TestClient):
    # CR-011 AC-6: "Cancelled" status supported globally, shown by default, and filterable
    meta = client.get("/api/meta", headers=VIEWER)
    assert meta.status_code == 200
    assert "Cancelled" in meta.json()["statuses"]

    c_res = client.post(
        "/api/projects",
        headers=ADMIN,
        json={
            "projectCode": "PRJ-CAN-01",
            "projectName": "Cancelled Initiative",
            "technology": "Web",
            "sbu": "CBPS",
            "clientEngagementName": "Omega Corp",
            "chargingType": "TBD",
            "projectOwner": "PM Lead",
            "status": "Cancelled",
            "ragHealth": "Amber",
            "plannedStartDate": "2026-10-01",
            "plannedEndDate": "2027-01-31",
            "phases": [
                {
                    "name": "Initiation",
                    "sortOrder": 0,
                    "plannedStartDate": "2026-10-01",
                    "plannedEndDate": "2027-01-31",
                    "progressPercent": 10,
                    "status": "Cancelled",
                }
            ],
        },
    )
    assert c_res.status_code == 201
    c_proj = c_res.json()
    assert c_proj["status"] == "Cancelled"
    assert c_proj["phases"][0]["status"] == "Cancelled"

    active_res = client.post(
        "/api/projects",
        headers=ADMIN,
        json={
            "projectCode": "PRJ-ACT-02",
            "projectName": "Active Portal",
            "technology": "AI",
            "sbu": "GBS",
            "clientEngagementName": "Omega Corp",
            "chargingType": "SHI",
            "projectOwner": "PM Lead",
            "status": "In Progress",
            "ragHealth": "Green",
            "plannedStartDate": "2026-11-01",
            "plannedEndDate": "2027-03-31",
        },
    )
    assert active_res.status_code == 201
    active_proj = active_res.json()

    # Shown by default in unfiltered list
    all_list = client.get("/api/projects", headers=VIEWER).json()
    assert all_list["totalCount"] == 2
    assert len(all_list["projects"]) == 2

    # Filtered strictly to Cancelled
    only_cancelled = client.get("/api/projects?status=Cancelled", headers=VIEWER).json()
    assert [p["projectCode"] for p in only_cancelled["projects"]] == ["PRJ-CAN-01"]

    # Transition active project to Cancelled via PUT
    upd = client.put(
        f"/api/projects/{active_proj['id']}",
        headers=ADMIN,
        json={
            "projectCode": "PRJ-ACT-02",
            "projectName": "Active Portal",
            "technology": "AI",
            "sbu": "GBS",
            "clientEngagementId": active_proj["clientEngagementId"],
            "chargingType": "SHI",
            "projectOwner": "PM Lead",
            "status": "Cancelled",
            "ragHealth": "Red",
            "plannedStartDate": "2026-11-01",
            "plannedEndDate": "2027-03-31",
            "phases": active_proj["phases"],
        },
    )
    assert upd.status_code == 200
    assert upd.json()["status"] == "Cancelled"
