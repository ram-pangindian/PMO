CREATE TABLE IF NOT EXISTS resource_import_batches (
    id TEXT PRIMARY KEY,
    file_name TEXT NOT NULL,
    uploaded_at TEXT NOT NULL,
    min_date TEXT NOT NULL,
    max_date TEXT NOT NULL,
    row_count INTEGER NOT NULL,
    total_hours REAL NOT NULL,
    replaced_rows INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS resource_worklogs (
    id TEXT PRIMARY KEY,
    batch_id TEXT NOT NULL REFERENCES resource_import_batches(id) ON DELETE CASCADE,
    issue_key TEXT NOT NULL,
    issue_summary TEXT NOT NULL DEFAULT '',
    hours REAL NOT NULL,
    work_date TEXT NOT NULL,
    work_datetime TEXT NOT NULL DEFAULT '',
    username TEXT NOT NULL,
    full_name TEXT NOT NULL,
    period TEXT NOT NULL DEFAULT '',
    issue_type TEXT NOT NULL,
    issue_status TEXT NOT NULL DEFAULT '',
    project_key TEXT NOT NULL,
    project_name TEXT NOT NULL DEFAULT '',
    epic_link TEXT NOT NULL DEFAULT '',
    work_description TEXT NOT NULL DEFAULT '',
    reporter TEXT NOT NULL DEFAULT '',
    billable TEXT NOT NULL DEFAULT '',
    label_1 TEXT NOT NULL DEFAULT '',
    is_btl INTEGER NOT NULL DEFAULT 0,
    is_epic_exception INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_rw_work_date ON resource_worklogs(work_date);
CREATE INDEX IF NOT EXISTS idx_rw_username ON resource_worklogs(username);
CREATE INDEX IF NOT EXISTS idx_rw_project_key ON resource_worklogs(project_key);
CREATE INDEX IF NOT EXISTS idx_rw_issue_type ON resource_worklogs(issue_type);
CREATE INDEX IF NOT EXISTS idx_rw_batch_id ON resource_worklogs(batch_id);
