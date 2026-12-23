-- ============================================================================
-- PLAN-OPS-10 & PLAN-PER-08: Read-only PostgreSQL Health, RLS & Volatility Audit
-- Safe to run on Staging/Production (SELECT only — zero mutations).
-- ============================================================================

-- 1. Tables in public schema WITHOUT Row Level Security enabled
SELECT 'TABLES_WITHOUT_RLS' AS check_name, count(*) AS value
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity;

-- 2. Verify auth_* helper functions are STABLE (initPlan friendly)
SELECT 'AUTH_HELPER_VOLATILITY' AS check_name, p.proname, p.provolatile
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('auth_nevanta_role', 'auth_nevanta_user_id', 'auth_nevanta_hubs', 'is_hub_allowed')
ORDER BY p.proname;

-- 3. Top 10 largest tables in public schema
SELECT 'TOP_TABLES' AS check_name, c.relname,
       pg_size_pretty(pg_total_relation_size(c.oid)) AS total_size
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r'
ORDER BY pg_total_relation_size(c.oid) DESC
LIMIT 10;

-- 4. Active connection count by state
SELECT 'CONNECTIONS' AS check_name, state, count(*)
FROM pg_stat_activity
WHERE datname = current_database()
GROUP BY state;
