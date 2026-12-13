CREATE TABLE IF NOT EXISTS users (
  wa_id TEXT PRIMARY KEY,
  display_name TEXT,
  language TEXT,
  opted_in_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS plans (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  duration_days INTEGER NOT NULL DEFAULT 30,
  daily_limit INTEGER NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true
);
INSERT INTO plans(code,name,price_cents,currency,duration_days,daily_limit) VALUES
 ('free','Free',0,'USD',0,20),
 ('starter','Starter',200,'USD',30,100),
 ('pro','Pro',500,'USD',30,300),
 ('ultimate','Ultimate',1000,'USD',30,1000)
ON CONFLICT(code) DO UPDATE SET name=EXCLUDED.name,price_cents=EXCLUDED.price_cents,currency=EXCLUDED.currency,duration_days=EXCLUDED.duration_days,daily_limit=EXCLUDED.daily_limit;
CREATE TABLE IF NOT EXISTS subscriptions (
  id BIGSERIAL PRIMARY KEY,
  wa_id TEXT NOT NULL REFERENCES users(wa_id),
  plan_code TEXT NOT NULL REFERENCES plans(code),
  starts_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('active','expired','cancelled')),
  billed_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS subscriptions_user_expiry_idx ON subscriptions(wa_id,status,expires_at DESC);
CREATE TABLE IF NOT EXISTS payments (
  id BIGSERIAL PRIMARY KEY,
  wa_id TEXT NOT NULL REFERENCES users(wa_id),
  plan_code TEXT NOT NULL REFERENCES plans(code),
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  provider TEXT NOT NULL DEFAULT 'ecocash',
  provider_reference TEXT UNIQUE,
  status TEXT NOT NULL CHECK(status IN ('pending','verified','rejected')),
  billed_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  verified_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS usage_daily (
  wa_id TEXT NOT NULL REFERENCES users(wa_id),
  usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
  messages INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(wa_id,usage_date)
);
CREATE TABLE IF NOT EXISTS inbound_events (
  event_id TEXT PRIMARY KEY,
  wa_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS audit_log (
  id BIGSERIAL PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
