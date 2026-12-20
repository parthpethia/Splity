-- Match all sibling Prisma-managed tables: revoke Data API access and enable RLS
-- on public."GroupBalanceCache" so it cannot be read or modified via PostgREST.

REVOKE ALL ON TABLE public."GroupBalanceCache" FROM PUBLIC;
REVOKE ALL ON TABLE public."GroupBalanceCache" FROM anon;
REVOKE ALL ON TABLE public."GroupBalanceCache" FROM authenticated;

ALTER TABLE public."GroupBalanceCache" ENABLE ROW LEVEL SECURITY;
