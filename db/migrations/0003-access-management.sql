-- 0003: account approval status, administrator identity, and audit trail.
-- Apply after 0001 and 0002. Existing accounts keep their identity and data.
-- Accounts with a legacy grant become approved; others become pending.

CREATE TABLE IF NOT EXISTS auth.user_access (
  user_id text PRIMARY KEY REFERENCES auth."user" (id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'blocked')),
  is_admin boolean NOT NULL DEFAULT false,
  status_changed_at timestamptz NOT NULL DEFAULT now(),
  status_changed_by text REFERENCES auth."user" (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS user_access_status_idx ON auth.user_access (status);

CREATE TABLE IF NOT EXISTS auth.access_audit_log (
  id bigserial PRIMARY KEY,
  target_user_id text NOT NULL,
  actor_user_id text,
  previous_status text,
  new_status text NOT NULL CHECK (new_status IN ('pending', 'approved', 'rejected', 'blocked')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS access_audit_log_target_idx ON auth.access_audit_log (target_user_id, created_at DESC);

INSERT INTO auth.user_access (user_id, status, is_admin)
SELECT
  u.id,
  CASE
    WHEN lower(u.email) = 'guilhermemartiniramirez@gmail.com' THEN 'approved'
    WHEN EXISTS (SELECT 1 FROM auth.legacy_data_access l WHERE l.user_id = u.id) THEN 'approved'
    ELSE 'pending'
  END,
  lower(u.email) = 'guilhermemartiniramirez@gmail.com'
FROM auth."user" u
ON CONFLICT (user_id) DO NOTHING;
