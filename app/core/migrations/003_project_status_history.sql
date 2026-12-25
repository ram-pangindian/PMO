PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS project_status_history (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    from_status TEXT,
    to_status TEXT NOT NULL,
    changed_at TEXT NOT NULL,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_psh_project_id
    ON project_status_history(project_id, changed_at);

INSERT INTO project_status_history (id, project_id, from_status, to_status, changed_at)
SELECT
    'init-' || p.id,
    p.id,
    NULL,
    p.status,
    p.created_at
FROM projects p
WHERE NOT EXISTS (
    SELECT 1
    FROM project_status_history h
    WHERE h.project_id = p.id
);
