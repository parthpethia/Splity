-- Add revocable opaque inviteToken for shared groups.
-- Stored verbatim so group admins can re-share or rotate it via admin-only endpoints.
-- Direct 1-on-1 groups (isDirect = true) must never have an inviteToken.
-- RLS remains strictly locked (deny-all for anon/authenticated); accessed only server-side.

ALTER TABLE public."Group"
  ADD COLUMN IF NOT EXISTS "inviteToken" text,
  ADD COLUMN IF NOT EXISTS "inviteTokenRotatedAt" timestamp(3);

CREATE UNIQUE INDEX IF NOT EXISTS "Group_inviteToken_key"
  ON public."Group" ("inviteToken")
  WHERE "inviteToken" IS NOT NULL;
