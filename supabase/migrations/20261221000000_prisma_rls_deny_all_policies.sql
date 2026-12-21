-- Resolve Supabase Database Linter 0008_rls_enabled_no_policy (INFO) across all
-- server-only Prisma-managed tables in public.
--
-- These tables are queried exclusively by the Next.js backend via Prisma (never
-- directly through Supabase PostgREST/Data API; only public.profiles is exposed to
-- authenticated Supabase clients). Adding an explicit deny-all policy for
-- anon/authenticated documents the intentional lock and clears the linter while
-- keeping direct Data API access completely blocked.

DO $$
DECLARE
  tbl text;
  prisma_tables text[] := ARRAY[
    'Activity',
    'Category',
    'Expense',
    'ExpenseComment',
    'ExpenseDocument',
    'ExpensePaidFor',
    'ExpensePayer',
    'Friend',
    'Group',
    'GroupBalanceCache',
    'Participant',
    'RecurringExpenseLink',
    'UserGroup',
    '_prisma_migrations'
  ];
BEGIN
  FOREACH tbl IN ARRAY prisma_tables
  LOOP
    IF to_regclass(format('public.%I', tbl)) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC', tbl);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon', tbl);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM authenticated', tbl);
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      EXECUTE format(
        'DROP POLICY IF EXISTS "Deny direct Data API access" ON public.%I',
        tbl
      );
      EXECUTE format(
        'CREATE POLICY "Deny direct Data API access" ON public.%I FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)',
        tbl
      );
    END IF;
  END LOOP;
END
$$;
