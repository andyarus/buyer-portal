CREATE SCHEMA IF NOT EXISTS connectivity;
-- statement
CREATE TABLE IF NOT EXISTS connectivity.probes (
    id uuid PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now()
);
-- statement
CREATE INDEX IF NOT EXISTS probes_time_idx ON connectivity.probes(created_at);
