-- Versioned migration 0002: server-side session revocation & runner job tracking
-- Preserves all existing tables and rows from 0001_init.sql.

CREATE TABLE IF NOT EXISTS revoked_sessions (
  jti TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL,
  revoked_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS runner_dispatches (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  runner_url TEXT NOT NULL,
  status TEXT NOT NULL,
  error TEXT,
  dispatched_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_revoked_exp ON revoked_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_runner_job ON runner_dispatches(job_id);
