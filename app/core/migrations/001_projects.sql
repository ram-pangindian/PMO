PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS client_engagements (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    normalized_name TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    project_code TEXT NOT NULL UNIQUE,
    project_name TEXT NOT NULL,
    technology TEXT NOT NULL,
    sbu TEXT NOT NULL,
    client_engagement_id TEXT NOT NULL,
    charging_type TEXT NOT NULL,
    project_owner TEXT NOT NULL,
    status TEXT NOT NULL,
    rag_health TEXT NOT NULL,
    planned_start_date TEXT NOT NULL,
    planned_end_date TEXT NOT NULL,
    actual_start_date TEXT,
    actual_end_date TEXT,
    progress_percent INTEGER NOT NULL DEFAULT 0,
    remarks TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (client_engagement_id) REFERENCES client_engagements(id)
);

CREATE TABLE IF NOT EXISTS lifecycle_phases (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    sort_order INTEGER NOT NULL,
    planned_start_date TEXT NOT NULL,
    planned_end_date TEXT NOT NULL,
    actual_start_date TEXT,
    actual_end_date TEXT,
    progress_percent INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS milestones (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    target_date TEXT NOT NULL,
    actual_date TEXT,
    is_completed INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_phases_project ON lifecycle_phases(project_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_milestones_project ON milestones(project_id, target_date);
