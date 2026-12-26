CREATE TABLE IF NOT EXISTS sessions (
  sid varchar PRIMARY KEY,
  sess jsonb NOT NULL,
  expire timestamp NOT NULL
);
CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON sessions (expire);

CREATE TABLE IF NOT EXISTS users (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar UNIQUE,
  first_name varchar,
  last_name varchar,
  profile_image_url varchar,
  credits integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id text PRIMARY KEY,
  display_name text,
  username text,
  language text NOT NULL DEFAULT 'en',
  timezone text NOT NULL DEFAULT 'UTC',
  plan text NOT NULL DEFAULT 'free',
  ai_credits integer NOT NULL DEFAULT 10,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS projects (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  title text NOT NULL,
  type text NOT NULL,
  thumbnail_url text,
  canvas_data text,
  is_public boolean NOT NULL DEFAULT false,
  is_ai_generated boolean NOT NULL DEFAULT false,
  tags text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ai_generations (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  project_id text,
  prompt text NOT NULL,
  result text NOT NULL,
  style text,
  type text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ai_generation_runs (
  id text PRIMARY KEY,
  generation_id text NOT NULL,
  user_id text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  provider text NOT NULL DEFAULT 'openai',
  model text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

CREATE TABLE IF NOT EXISTS ai_generation_run_events (
  id text PRIMARY KEY,
  run_id text NOT NULL,
  status text NOT NULL,
  message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS exports (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  project_id text NOT NULL,
  url text,
  format text NOT NULL DEFAULT 'png',
  size integer,
  width integer,
  height integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS export_jobs (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  project_id text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  format text NOT NULL DEFAULT 'png',
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS export_artifacts (
  id text PRIMARY KEY,
  export_job_id text NOT NULL,
  url text NOT NULL,
  width integer NOT NULL,
  height integer NOT NULL,
  size integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS roblox_connections (
  id text PRIMARY KEY,
  user_id text NOT NULL UNIQUE,
  roblox_user_id text NOT NULL,
  roblox_username text NOT NULL,
  access_token text,
  refresh_token text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  last_refresh_at timestamptz,
  last_error_code text,
  last_error_message text,
  token_invalidated_at timestamptz,
  disconnected_at timestamptz,
  connected_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  revoked_by_user boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS roblox_oauth_states (
  state text PRIMARY KEY,
  user_id text NOT NULL,
  verifier text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS roblox_upload_jobs (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  project_id text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  item_type text,
  export_job_id text,
  export_artifact_id text,
  export_artifact_url text,
  retry_count integer NOT NULL DEFAULT 0,
  last_error_code text,
  last_error_message text,
  roblox_asset_id text,
  roblox_upload_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS roblox_upload_events (
  id text PRIMARY KEY,
  upload_job_id text NOT NULL,
  status text NOT NULL,
  code text,
  message text,
  detail text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS share_links (
  id text PRIMARY KEY,
  token text NOT NULL UNIQUE,
  project_id text NOT NULL,
  user_id text NOT NULL,
  is_public boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS credit_transactions (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  type text NOT NULL,
  credits integer NOT NULL,
  amount_nok integer,
  stripe_session_id text UNIQUE,
  upload_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS billing_products (
  id text PRIMARY KEY,
  provider text NOT NULL DEFAULT 'stripe',
  provider_product_id text NOT NULL UNIQUE,
  name text NOT NULL,
  active text NOT NULL DEFAULT 'true',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS billing_prices (
  id text PRIMARY KEY,
  product_id text NOT NULL,
  provider_price_id text NOT NULL UNIQUE,
  currency text NOT NULL DEFAULT 'nok',
  amount integer NOT NULL,
  interval text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS billing_subscriptions (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  provider_subscription_id text NOT NULL UNIQUE,
  status text NOT NULL,
  current_period_end timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS billing_invoices (
  id text PRIMARY KEY,
  subscription_id text,
  provider_invoice_id text NOT NULL UNIQUE,
  status text NOT NULL,
  amount_paid integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS entitlements (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  key text NOT NULL,
  source text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
