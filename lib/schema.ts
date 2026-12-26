export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users(
  id text PRIMARY KEY, email text UNIQUE NOT NULL, name text NOT NULL, password_hash text, google_id text UNIQUE,
  role text NOT NULL DEFAULT 'user', plan text NOT NULL DEFAULT 'free', plan_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS sessions(
  token_hash text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS password_resets(
  token_hash text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS settings(key text PRIMARY KEY, value text NOT NULL);
CREATE TABLE IF NOT EXISTS audit_logs(
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, action text NOT NULL, detail text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS jobs(
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, type text NOT NULL, payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'queued', message text NOT NULL DEFAULT 'Menunggu giliran', error text, attempts int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS jobs_queue ON jobs(status, created_at);
CREATE TABLE IF NOT EXISTS usage_events(
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind text NOT NULL, amount int NOT NULL,
  job_id text, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS usage_month ON usage_events(user_id, kind, created_at);
CREATE TABLE IF NOT EXISTS researches(
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, theme text NOT NULL, category text NOT NULL,
  sources jsonb NOT NULL DEFAULT '[]', analysis jsonb, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS ideas(
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  research_id text REFERENCES researches(id) ON DELETE SET NULL, title text NOT NULL, theme text NOT NULL, category text NOT NULL,
  data jsonb NOT NULL, score int, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS uploads(
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, name text NOT NULL, file text NOT NULL,
  size bigint NOT NULL, duration real NOT NULL, width int NOT NULL, height int NOT NULL, has_audio boolean NOT NULL,
  words jsonb, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS videos(
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  upload_id text REFERENCES uploads(id) ON DELETE CASCADE, idea_id text REFERENCES ideas(id) ON DELETE SET NULL,
  title text NOT NULL, caption text NOT NULL DEFAULT '', hashtags text NOT NULL DEFAULT '', score int, note text NOT NULL DEFAULT '',
  settings jsonb NOT NULL, status text NOT NULL DEFAULT 'queued', file text, thumb text, duration real, version int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS plans(
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, video_id text REFERENCES videos(id) ON DELETE SET NULL,
  idea_id text REFERENCES ideas(id) ON DELETE SET NULL, title text NOT NULL, caption text NOT NULL DEFAULT '', platform text NOT NULL,
  scheduled_at timestamptz, status text NOT NULL DEFAULT 'draft', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS payments(
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, plan text NOT NULL, amount int NOT NULL,
  status text NOT NULL DEFAULT 'pending', created_at timestamptz NOT NULL DEFAULT now(), paid_at timestamptz);
CREATE TABLE IF NOT EXISTS trends_cache(geo text PRIMARY KEY, items jsonb NOT NULL, fetched_at timestamptz NOT NULL);
`;
