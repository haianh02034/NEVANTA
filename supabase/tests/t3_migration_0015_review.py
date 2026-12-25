"""Local SQL regression suite for the independent review of 0015."""

import argparse
from contextlib import contextmanager
import json
from pathlib import Path
import subprocess
import time
import unittest
from uuid import uuid4


ROOT = Path(__file__).resolve().parents[2]
MIGRATION = "supabase/migrations/202612240015_t3_transaction_integrity.sql"
ORIGINAL = "2ddaab9"
DOCKER = [
    "docker", "--host", "npipe:////./pipe/dockerDesktopLinuxEngine",
    "exec", "-i", "supabase_db_nevanta", "psql", "-XqAt",
    "-h", "127.0.0.1", "-U", "supabase_admin", "-v", "ON_ERROR_STOP=1",
    "-v", "VERBOSITY=verbose",
]
ACTOR = """
DO $$ BEGIN
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000015', true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
END $$;
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  IF public.auth_nevanta_role() IS DISTINCT FROM 'ACT-12' THEN
    RAISE EXCEPTION 'Missing synthetic ACT-12 fixture';
  END IF;
END $$;
"""
RECORD_COST = (
    "public.rpc_record_cost('HUB-DHP','KH-01','OTHER','T3 review',10000,"
    "'NEVANTA','EV-D1-01','{}')"
)
NEW_COST = """
INSERT INTO public.cost_records
  (cost_id,hub_id,customer_id,category,amount,description,incurred_date,approved_by,period_code)
VALUES ('COST-REVIEW','HUB-DHP','KH-01','OTHER',10000,'synthetic',CURRENT_DATE,'usr-pm-01','{}')
"""
NEW_ALLOCATION = """
INSERT INTO public.cost_allocations
  (cost_allocation_id,cost_id,cost_rule_id,customer_id,hub_id,placement_id,
   allocated_amount,denominator_type,denominator_value,period_code)
VALUES ('CAL-REVIEW','COST-01','CAR-DEFAULT-V1','KH-01','HUB-DHP','PLC-01',1,'START',1,'{}')
"""
PLACE_DUP = """
INSERT INTO public.placements
  (placement_id,cohort_id,application_id,person_id,customer_id,site_id,hub_id,d1_date,status)
SELECT 'PLC-REVIEW-DUP',cohort_id,application_id,person_id,customer_id,site_id,hub_id,d1_date,status
FROM public.placements WHERE placement_id='PLC-01';
"""
CONCLUSION_DUP = """
INSERT INTO public.checkpoint_conclusions
  (conclusion_id,checkpoint_id,entered_by,conclusion_version,metric_code,conclusion_code,conclusion_status)
SELECT 'CONC-REVIEW-DUP',checkpoint_id,entered_by,conclusion_version,metric_code,conclusion_code,'APPROVED'
FROM public.checkpoint_conclusions WHERE conclusion_id='CONC-04-A';
"""
NEW_CHARGE = """
INSERT INTO public.charges
  (charge_id,direction,object_type,object_ref_id,fee_type,milestone,entitlement_key,
   counterparty_id,counterparty_name,hub_id,amount,charge_status,created_by)
SELECT '{}','{}','{}','{}',fee_type,milestone,'{}',
       counterparty_id,'Synthetic',hub_id,amount,'DRAFT',created_by
FROM public.charges WHERE charge_id='CHG-01';
"""
LOCK_SNAPSHOT = """
INSERT INTO public.period_snapshots
  (snapshot_id,snapshot_type,period_code,as_of_date,requested_by,checksum,status)
VALUES ('SNAP-REVIEW','COMMERCIAL','{}',CURRENT_DATE,'usr-fin-01','review','{}');
"""
LOCK_RPC = "public.rpc_lock_period_snapshot('SNAP-REVIEW')"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT).decode()


def execute(db, statement):
    return subprocess.run(
        [*DOCKER, "-d", db], input=statement, stdout=subprocess.PIPE,
        stderr=subprocess.PIPE, encoding="utf-8", timeout=35,
    )


def sql(db, statement):
    result = execute(db, statement)
    if result.returncode:
        raise AssertionError(result.stderr)
    return result.stdout.strip()


def actor_call(expression):
    return ACTOR + "SELECT " + expression + ";\n"


def clear_rejection(test, result, marker):
    test.assertNotEqual(result.returncode, 0, result.stdout)
    test.assertIn(marker, result.stderr)


@contextmanager
def disposable(template):
    db = "nevanta_t3_review_" + uuid4().hex
    sql("template1", f"CREATE DATABASE {db} TEMPLATE {template};")
    try:
        yield db
    finally:
        sql("template1", f"DROP DATABASE {db};")


@contextmanager
def session(db, label, isolation="READ COMMITTED"):
    with subprocess.Popen(
        [*DOCKER, "-d", db], stdin=subprocess.PIPE,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, encoding="utf-8",
    ) as proc:
        def send(statement):
            proc.stdin.write(statement + "\n")
            proc.stdin.flush()
        send(f"SET application_name='{label}'; SET statement_timeout='12s'; BEGIN ISOLATION LEVEL {isolation};")
        try:
            yield proc, send
        finally:
            if not proc.stdin.closed:
                proc.stdin.close()


def wait_for(db, label, condition):
    deadline = time.monotonic() + 8
    while time.monotonic() < deadline:
        if sql(db, f"""
            SELECT EXISTS (SELECT FROM pg_stat_activity
            WHERE datname=current_database() AND application_name='{label}' AND ({condition}));
        """) == "t":
            return
        time.sleep(0.05)
    raise AssertionError(f"{label} did not reach {condition}")


class Review(unittest.TestCase):
    def test_seed_can_be_replayed_after_the_financial_period_is_locked(self):
        with disposable(self.schema_only) as db:
            sql(db, self.migration)
            seed = (ROOT / "supabase/seed.sql").read_text(encoding="utf-8")
            sql(db, seed)
            sql(db, seed)
            self.assertEqual(sql(db, "SELECT count(*) FROM cost_records WHERE cost_id='COST-01';"), "1")

    def test_locked_cost_and_allocation_mutations(self):
        for insert, table, id_column, fixture in (
            (NEW_COST, "cost_records", "cost_id", "COST-REVIEW"),
            (NEW_ALLOCATION, "cost_allocations", "cost_allocation_id", "CAL-REVIEW"),
        ):
            with disposable(self.hardened) as db:
                sql(db, insert.format("T3-CLOSED"))
                sql(db, LOCK_SNAPSHOT.format("T3-CLOSED", "LOCKED"))
                scope = f"WHERE {id_column}='{fixture}'"
                for statement in (
                    insert.replace(fixture, fixture + "-NEW").format("T3-CLOSED"),
                    f"UPDATE {table} SET period_code=period_code {scope}",
                    f"UPDATE {table} SET period_code='T3-OPEN' {scope}",
                    f"UPDATE {table} SET customer_id=NULL {scope}",
                    f"DELETE FROM {table} {scope}",
                ):
                    with self.subTest(table=table, statement=statement):
                        clear_rejection(self, execute(db, "BEGIN; " + statement + "; ROLLBACK;"), "PERIOD_LOCKED")
                sql(db, LOCK_SNAPSHOT.replace("SNAP-REVIEW", "SNAP-OTHER").format("T3-OTHER", "DRAFT"))
                open_id = fixture + "-OPEN"
                sql(db, insert.replace(fixture, open_id).format("T3-OPEN"))
                with self.subTest(table=table, operation="move into locked"):
                    clear_rejection(self, execute(db, f"UPDATE {table} SET period_code='T3-CLOSED' WHERE {id_column}='{open_id}';"), "PERIOD_LOCKED")
                sql(db, f"UPDATE {table} SET period_code='T3-OTHER' WHERE {id_column}='{open_id}';")
                sql(db, f"DELETE FROM {table} WHERE {id_column}='{open_id}';")

    def test_support_approval_is_atomic_in_locked_period(self):
        with disposable(self.hardened) as db:
            before = self.support_counts(db)
            if self.original:
                result = execute(db, "BEGIN;\n" + actor_call(
                    "public.rpc_approve_support_service_cost('CASE-01',10000)"
                ) + "COMMIT;")
                clear_rejection(self, result, "PERIOD_LOCKED")
            else:
                sql(db, LOCK_SNAPSHOT.format("Q4/2024", "LOCKED"))
                result = self.approve_support(db, "DATE '2024-12-31'", "'EV-SUP-01'")
                self.assertEqual(result["error_code"], "PERIOD_LOCKED")
                self.assertIn("Q4/2024", result["message"])
            self.assertEqual(self.support_counts(db), before)

    def approve_support(self, db, incurred_on, evidence_id):
        return json.loads(sql(db, "BEGIN;\n" + actor_call(
            f"public.rpc_approve_support_service_cost('CASE-01',{incurred_on},{evidence_id},10000)"
        ) + "COMMIT;"))

    def test_support_cost_uses_actual_date_and_selected_evidence(self):
        for actual_date, period in (("2024-12-31", "Q4/2024"), ("2025-01-01", "Q1/2025")):
            with self.subTest(actual_date=actual_date), disposable(self.hardened) as db:
                sql(db, """
                    INSERT INTO evidences
                      (evidence_id,person_id,object_ref_id,category,title,allowed_use,verification_status,uploaded_by)
                    VALUES ('EV-COST-REVIEW','PER-01','CASE-01','SUPPORT_COMPLAINT',
                            'Synthetic cost document','SUPPORT_ONLY','VERIFIED','usr-ons-01');
                """)
                result = self.approve_support(db, f"DATE '{actual_date}'", "'EV-COST-REVIEW'")
                self.assertTrue(result["ok"])
                self.assertEqual(result["period_code"], period)
                row = sql(db, "SELECT incurred_date,period_code,evidence_id FROM cost_records WHERE case_id='CASE-01';")
                self.assertEqual(row, f"{actual_date}|{period}|EV-COST-REVIEW")

    def test_support_cost_requires_past_or_current_date_and_case_evidence(self):
        with disposable(self.hardened) as db:
            before = self.support_counts(db)
            for day, evidence, code in (
                ("NULL", "'EV-SUP-01'", "INCURRED_DATE_REQUIRED"),
                ("((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + 1)", "'EV-SUP-01'", "FUTURE_DATE_NOT_ALLOWED"),
                ("DATE '2024-12-31'", "NULL", "EVIDENCE_REQUIRED"),
                ("DATE '2024-12-31'", "' '", "EVIDENCE_REQUIRED"),
                ("DATE '2024-12-31'", "'NOT-FOUND'", "INVALID_SUPPORT_EVIDENCE"),
                ("DATE '2024-12-31'", "'EV-D1-01'", "INVALID_SUPPORT_EVIDENCE"),
            ):
                with self.subTest(code=code, evidence=evidence):
                    self.assertEqual(self.approve_support(db, day, evidence)["error_code"], code)
                    self.assertEqual(self.support_counts(db), before)
            result = execute(db, "BEGIN;\n" + actor_call(
                "public.rpc_approve_support_service_cost('CASE-01',10000)"
            ) + "ROLLBACK;")
            clear_rejection(self, result, "42883")

    def test_explicit_period_is_required_for_other_cost_writes(self):
        self.assertEqual(sql(self.hardened, """
            SELECT column_default FROM information_schema.columns
            WHERE table_schema='public' AND table_name='cost_records' AND column_name='period_code';
        """), "")
        for call in (
            "public.rpc_record_cost('HUB-DHP','KH-01','OTHER','Review',10000,'NEVANTA','EV-D1-01')",
            "public.rpc_allocate_costs('COST-01')",
        ):
            with self.subTest(call=call):
                result = json.loads(sql(self.hardened, "BEGIN;\n" + actor_call(call) + "ROLLBACK;"))
                self.assertEqual(result["error_code"], "PERIOD_REQUIRED")

    def support_counts(self, db):
        return sql(db, """
            SELECT service_purchase_status,
              (SELECT count(*) FROM approvals WHERE object_id='CASE-01'),
              (SELECT count(*) FROM cost_records WHERE case_id='CASE-01'),
              (SELECT count(*) FROM case_events WHERE case_id='CASE-01')
            FROM support_cases WHERE case_id='CASE-01';
        """)

    def test_allocate_costs_cannot_add_or_move_locked_allocations(self):
        with disposable(self.hardened) as db:
            def allocate(period):
                return execute(db, "BEGIN;\n" + actor_call(
                    f"public.rpc_allocate_costs('COST-01','{period}')"
                ) + "COMMIT;")
            clear_rejection(self, allocate("Q1/2027"), "PERIOD_LOCKED")
            self.assertEqual(allocate("T3-ALLOC").returncode, 0)
            before = sql(db, "SELECT array_agg(cost_allocation_id ORDER BY cost_allocation_id) FROM cost_allocations;")
            sql(db, LOCK_SNAPSHOT.format("T3-ALLOC", "LOCKED"))
            for period in ("T3-ALLOC", "T3-OTHER"):
                with self.subTest(period=period):
                    clear_rejection(self, allocate(period), "PERIOD_LOCKED")
                    self.assertEqual(sql(db, "SELECT array_agg(cost_allocation_id ORDER BY cost_allocation_id) FROM cost_allocations;"), before)

    def test_read_committed_period_lock_both_orders(self):
        for first in ("lock", "cost"):
            with self.subTest(first=first), disposable(self.hardened) as db:
                sql(db, LOCK_SNAPSHOT.format("T3-RACE", "DRAFT"))
                second = "cost" if first == "lock" else "lock"
                calls = {"lock": LOCK_RPC, "cost": RECORD_COST.format("T3-RACE")}
                with session(db, first) as (a, send_first), session(db, second) as (b, send_second):
                    send_first(actor_call(calls[first]))
                    wait_for(db, first, "state='idle in transaction' AND query LIKE 'SELECT public.rpc_%'")
                    send_second(actor_call(calls[second]))
                    wait_for(db, second, "wait_event='advisory'")
                    send_first("COMMIT;")
                    send_second("COMMIT;")
                    for proc in (a, b):
                        proc.stdin.close()
                        self.assertEqual(proc.wait(timeout=15), 0, proc.stderr.read())
                    cost_result = json.loads((a if first == "cost" else b).stdout.read().strip())
                if first == "lock":
                    self.assertEqual(cost_result["error_code"], "PERIOD_LOCKED")
                else:
                    self.assertTrue(cost_result["ok"])
                self.assertEqual(sql(db, "SELECT count(*) FROM cost_records WHERE period_code='T3-RACE';"), str(int(first == "cost")))

    def test_direct_writes_serialize_against_snapshot_lock(self):
        for insert, table in ((NEW_COST, "cost_records"), (NEW_ALLOCATION, "cost_allocations")):
            with self.subTest(table=table), disposable(self.hardened) as db:
                sql(db, LOCK_SNAPSHOT.format("T3-RACE", "DRAFT"))
                with session(db, "lock") as (a, send_lock), session(db, "writer") as (b, send_write):
                    send_lock(actor_call(LOCK_RPC))
                    wait_for(db, "lock", "state='idle in transaction' AND query LIKE 'SELECT public.rpc_%'")
                    send_write(insert.format("T3-RACE") + ";")
                    wait_for(db, "writer", "wait_event='advisory' OR (state='idle in transaction' AND query LIKE '%INSERT INTO%')")
                    self.assertEqual(sql(db, """
                        SELECT wait_event FROM pg_stat_activity
                        WHERE datname=current_database() AND application_name='writer';
                    """), "advisory")
                    send_lock("COMMIT;")
                    b.stdin.close()
                    self.assertNotEqual(b.wait(timeout=15), 0)
                    self.assertIn("PERIOD_LOCKED", b.stderr.read())
                    a.stdin.close()
                    self.assertEqual(a.wait(timeout=15), 0, a.stderr.read())
                self.assertEqual(sql(db, f"SELECT count(*) FROM {table} WHERE period_code='T3-RACE';"), "0")

    def test_repeatable_read_started_before_lock_cannot_write(self):
        with disposable(self.hardened) as db:
            sql(db, LOCK_SNAPSHOT.format("T3-RACE", "DRAFT"))
            with session(db, "cost", "REPEATABLE READ") as (proc, send):
                send("SELECT status FROM period_snapshots WHERE snapshot_id='SNAP-REVIEW';")
                wait_for(db, "cost", "state='idle in transaction' AND backend_xmin IS NOT NULL")
                sql(db, "BEGIN;\n" + actor_call(LOCK_RPC) + "COMMIT;")
                send(actor_call(RECORD_COST.format("T3-RACE")) + "COMMIT;")
                proc.stdin.close()
                self.assertNotEqual(proc.wait(timeout=15), 0, proc.stdout.read())
                self.assertIn("READ COMMITTED", proc.stderr.read())
            self.assertEqual(sql(db, "SELECT count(*) FROM cost_records WHERE period_code='T3-RACE';"), "0")

    def test_other_isolation_levels_are_rejected_for_direct_writes(self):
        for isolation in ("READ UNCOMMITTED", "REPEATABLE READ", "SERIALIZABLE"):
            for insert in (NEW_COST, NEW_ALLOCATION):
                with self.subTest(isolation=isolation, table=insert.split()[2]):
                    result = execute(self.hardened, f"BEGIN ISOLATION LEVEL {isolation};" + insert.format("T3-OPEN") + "; ROLLBACK;")
                    clear_rejection(self, result, "READ COMMITTED")

    def test_approved_conclusion_is_unique(self):
        result = execute(self.hardened, "BEGIN; " + CONCLUSION_DUP + "ROLLBACK;")
        clear_rejection(self, result, "23505")

    def test_replayed_observations_keep_current_conclusions(self):
        with disposable(self.hardened) as db:
            query = """
                SELECT count(*) FROM checkpoint_conclusions
                WHERE checkpoint_id='CP-01-D30' AND conclusion_status='AUTO_CONFIRMED';
            """
            before = sql(db, query)
            call = ("public.rpc_record_checkpoint_observation('CP-01-D30','EMPLOYER',"
                    "true,true,true,'Synthetic','email','review','EV-DX-01')")
            for _ in range(2):
                result = json.loads(sql(db, "BEGIN;\n" + actor_call(call) + "COMMIT;"))
                self.assertTrue(result["ok"])
            self.assertEqual(sql(db, query), before)

    def test_changed_observation_creates_a_new_conclusion_version(self):
        with disposable(self.hardened) as db:
            sql(db, "UPDATE checkpoint_observations SET recorded_at=now()-interval '1 day' WHERE checkpoint_id='CP-01-D30';")
            call = ("public.rpc_record_checkpoint_observation('CP-01-D30','EMPLOYER',"
                    "false,false,true,'Synthetic','email','review','EV-DX-01')")
            self.assertTrue(json.loads(sql(db, "BEGIN;\n" + actor_call(call) + "COMMIT;"))["ok"])
            self.assertEqual(sql(db, """
                SELECT conclusion_version, conclusion_status, count(*)
                FROM checkpoint_conclusions WHERE checkpoint_id='CP-01-D30'
                GROUP BY conclusion_version,conclusion_status ORDER BY conclusion_version,conclusion_status;
            """), "1|SUPERSEDED|2\n2|PENDING_APPROVAL|2")
            self.assertEqual(sql(db, "SELECT conclusion_version FROM checkpoints WHERE checkpoint_id='CP-01-D30';"), "2")

    def test_observation_retains_approved_conclusion(self):
        with disposable(self.hardened) as db:
            query = """
                SELECT checkpoint_status,reconciliation_mode,k03a_status,k03b_status,
                  (SELECT count(*) FROM checkpoint_conclusions WHERE checkpoint_id='CP-04-D30')
                FROM checkpoints WHERE checkpoint_id='CP-04-D30';
            """
            before = sql(db, query)
            call = ("public.rpc_record_checkpoint_observation('CP-04-D30','EMPLOYER',"
                    "true,true,true,'Synthetic','email','review','EV-DX-04')")
            result = json.loads(sql(db, "BEGIN;\n" + actor_call(call) + "COMMIT;"))
            self.assertTrue(result["ok"])
            self.assertEqual(sql(db, query), before)
            self.assertEqual(sql(db, """
                SELECT count(*) FROM checkpoint_observations
                WHERE checkpoint_id='CP-04-D30' AND note='review';
            """), "1")

    def test_preflight_and_migration_reject_existing_duplicates(self):
        fee_dup = NEW_CHARGE.format("CHG-REVIEW", "RECEIVABLE_CUSTOMER", "PERSON_REFERRAL", "PLC-01", "old-fee-key")
        for label, fixture in (("placements", PLACE_DUP), ("charges", fee_dup), ("checkpoint_conclusions", CONCLUSION_DUP)):
            with self.subTest(table=label), disposable(self.base) as db:
                sql(db, fixture)
                before = self.integrity_fingerprint(db)
                result = execute(db, self.migration)
                clear_rejection(self, result, "T3_0015_DUPLICATES")
                self.assertIn(label, result.stderr)
                self.assertEqual(self.integrity_fingerprint(db), before)
                report = sql(db, (ROOT / "supabase/scripts/t3_0015_preflight.sql").read_text(encoding="utf-8"))
                self.assertIn(label + "|1", report)
                self.assertEqual(self.integrity_fingerprint(db), before)

    def integrity_fingerprint(self, db):
        return sql(db, """
            SELECT (SELECT count(*) FROM placements),
              (SELECT count(*) FROM checkpoint_conclusions),
              (SELECT jsonb_object_agg(charge_id,entitlement_key) FROM charges),
              to_regclass('public.uq_placements_origin_application');
        """)

    def test_rollback_preserves_new_nonconflicting_charges(self):
        with disposable(self.hardened) as db:
            backup = sql(self.base, "SELECT entitlement_key FROM charges WHERE charge_id='CHG-01';")
            call = ("public.rpc_create_charge('RECEIVABLE_CUSTOMER','KH-01','Synthetic','HUB-DHP',"
                    "'PER-01','PLC-01','PLACEMENT','PLC-REVIEW','START_FEE','D1',10000)")
            charge_id = json.loads(sql(db, "BEGIN;\n" + actor_call(call) + "COMMIT;"))["charge_id"]
            self.rollback(db)
            self.assertEqual(sql(db, "SELECT entitlement_key FROM charges WHERE charge_id='CHG-01';"), backup)
            self.assertEqual(sql(db, f"SELECT entitlement_key FROM charges WHERE charge_id='{charge_id}';"),
                             "PLACEMENT:PLC-REVIEW:START_FEE:D1")
            self.assertEqual(sql(db, "SELECT to_regclass('public.uq_placements_origin_application');"), "")
            self.assertEqual(sql(db, """
                SELECT to_regprocedure('public.rpc_approve_support_service_cost(text,date,text,bigint)') IS NULL,
                       has_function_privilege('authenticated','public.rpc_approve_support_service_cost(text,bigint)','EXECUTE'),
                       has_function_privilege('anon','public.rpc_approve_support_service_cost(text,bigint)','EXECUTE'),
                       (SELECT column_default FROM information_schema.columns
                        WHERE table_schema='public' AND table_name='cost_records' AND column_name='period_code');
            """), "t|t|f|'Q1/2027'::text")

    def test_rollback_refuses_new_conflicts_atomically(self):
        with disposable(self.hardened) as db:
            sql(db, NEW_CHARGE.format("CHG-REVIEW", "PAYABLE_PARTNER", "PLACEMENT", "PLC-01",
                                      "PAYABLE_PARTNER:PLC-01:START_FEE:D1"))
            before = self.integrity_fingerprint(db)
            self.rollback(db, expected_error="T3_0015_ROLLBACK_CONFLICT")
            self.assertEqual(self.integrity_fingerprint(db), before)

    def rollback(self, db, expected_error=None):
        script = ROOT / "supabase/scripts/t3_0015_rollback.sql"
        self.assertTrue(script.is_file(), "Missing 0015 rollback script")
        statement = script.read_text(encoding="utf-8")
        if expected_error:
            clear_rejection(self, execute(db, statement), expected_error)
        else:
            sql(db, statement)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--original", action="store_true", help="Run the new tests against the reviewed 2ddaab9 SQL")
    options = parser.parse_args()
    Review.original = options.original
    assert sql("template1", "SELECT inet_server_addr() = '127.0.0.1'::inet;") == "t"
    Review.migration = git("show", f"{ORIGINAL}:{MIGRATION}") if options.original else (ROOT / MIGRATION).read_text(encoding="utf-8")

    with disposable("template0") as base:
        Review.base = base
        auth = sql("postgres", """
            SELECT pg_get_functiondef(oid) || ';' FROM pg_proc
            WHERE oid IN ('auth.uid()'::regprocedure, 'auth.jwt()'::regprocedure);
        """)
        sql(base, """
            CREATE SCHEMA IF NOT EXISTS auth;
            CREATE SCHEMA IF NOT EXISTS extensions;
            GRANT USAGE ON SCHEMA auth,extensions TO anon,authenticated,service_role;
            CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
        """ + auth)
        for path in git("ls-tree", "--name-only", "a0cf2a7", "supabase/migrations/").splitlines():
            sql(base, git("show", f"a0cf2a7:{path}"))
        with disposable(base) as schema_only:
            Review.schema_only = schema_only
            sql(base, git("show", "a0cf2a7:supabase/seed.sql"))
            sql(base, """
                UPDATE public.nevanta_users SET auth_uid='00000000-0000-4000-8000-000000000015'
                WHERE user_id='usr-pm-01';
            """)
            with disposable(base) as hardened:
                Review.hardened = hardened
                sql(hardened, Review.migration)
                suite = unittest.defaultTestLoader.loadTestsFromTestCase(Review)
                return unittest.TextTestRunner(verbosity=2).run(suite).wasSuccessful()


if __name__ == "__main__":
    raise SystemExit(0 if main() else 1)
