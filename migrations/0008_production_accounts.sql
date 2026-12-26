ALTER TABLE billing_subscriptions
  ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'premium',
  ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'stripe',
  ADD COLUMN IF NOT EXISTS provider_customer_id text,
  ADD COLUMN IF NOT EXISTS cancel_at_period_end boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS billing_customers (
  user_id varchar PRIMARY KEY REFERENCES users(id) ON DELETE RESTRICT,
  provider text NOT NULL DEFAULT 'stripe',
  provider_customer_id text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stripe_events (
  event_id text PRIMARY KEY,
  event_type text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now(),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS monthly_usage (
  user_id varchar NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  period text NOT NULL,
  generations integer NOT NULL DEFAULT 0,
  uploads integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, period)
);

CREATE TABLE IF NOT EXISTS app_secrets (
  name text PRIMARY KEY,
  value text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE roblox_connections
  ADD COLUMN IF NOT EXISTS access_token_encrypted text,
  ADD COLUMN IF NOT EXISTS refresh_token_encrypted text,
  ADD COLUMN IF NOT EXISTS token_key_version integer NOT NULL DEFAULT 1;

ALTER TABLE roblox_oauth_states
  ADD COLUMN IF NOT EXISTS nonce text,
  ADD COLUMN IF NOT EXISTS return_to text,
  ADD COLUMN IF NOT EXISTS purpose text NOT NULL DEFAULT 'login';

CREATE TABLE IF NOT EXISTS roblox_upload_attempts (
  id text PRIMARY KEY,
  user_id varchar NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  item_type text NOT NULL,
  display_name text NOT NULL,
  status text NOT NULL,
  roblox_operation_id text,
  roblox_asset_id text,
  moderation_state text,
  error_code text,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS roblox_upload_attempts_user_idx ON roblox_upload_attempts (user_id, created_at DESC);
