CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (length(name) BETWEEN 2 AND 100),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member','admin')),
  verified_at TIMESTAMPTZ,
  session_version INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'member';
ALTER TABLE users ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS session_version INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS auth_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_type TEXT NOT NULL CHECK (token_type IN ('verify_email','password_reset')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id,token_type)
);
CREATE INDEX IF NOT EXISTS auth_tokens_expiry_idx ON auth_tokens (expires_at);

CREATE TABLE IF NOT EXISTS listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES users(id),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 3 AND 120),
  description TEXT NOT NULL CHECK (length(description) BETWEEN 5 AND 1000),
  safety_acknowledged_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  category TEXT NOT NULL CHECK (category IN ('Produce','Pantry')),
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 500),
  unit TEXT NOT NULL CHECK (length(unit) BETWEEN 1 AND 24),
  pickup_area TEXT NOT NULL CHECK (length(pickup_area) BETWEEN 2 AND 120),
  pickup_address TEXT NOT NULL CHECK (length(pickup_address) BETWEEN 5 AND 250),
  pickup_instructions TEXT NOT NULL DEFAULT '' CHECK (length(pickup_instructions) <= 500),
  available_until TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available','reserved','collected','cancelled','expired')),
  reserved_by UUID REFERENCES users(id),
  reserved_at TIMESTAMPTZ,
  collected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (available_until > created_at),
  CHECK ((status = 'reserved' AND reserved_by IS NOT NULL AND reserved_at IS NOT NULL) OR status <> 'reserved')
);

ALTER TABLE listings ADD COLUMN IF NOT EXISTS safety_acknowledged_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE listings DROP CONSTRAINT IF EXISTS listings_category_check;
ALTER TABLE listings ADD CONSTRAINT listings_category_check CHECK (category IN ('Produce','Pantry')) NOT VALID;

CREATE INDEX IF NOT EXISTS listings_available_area_until_idx ON listings (pickup_area, available_until) WHERE status = 'available';
CREATE INDEX IF NOT EXISTS listings_owner_created_idx ON listings (owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS listings_reserved_by_idx ON listings (reserved_by, reserved_at DESC) WHERE reserved_by IS NOT NULL;

CREATE TABLE IF NOT EXISTS listing_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (reason IN ('food_safety','spam','inaccurate','harassment','other')),
  details TEXT NOT NULL DEFAULT '' CHECK (length(details) <= 1000),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','reviewing','dismissed','removed')),
  reviewed_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ,
  UNIQUE (listing_id, reporter_id)
);

CREATE INDEX IF NOT EXISTS listing_reports_queue_idx ON listing_reports (created_at) WHERE status IN ('open','reviewing');
