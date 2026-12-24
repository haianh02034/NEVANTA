"""Regression checks for migration 0015 on a disposable local Supabase clone."""

import json
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor


if len(sys.argv) != 2 or sys.argv[1] not in {"nevanta_t3_before", "nevanta_t3_after", "nevanta_t3_verify"}:
    raise SystemExit("Choose a disposable local T3 database (before, after or verify).")

COMMAND = [
    "docker", "--host", "npipe:////./pipe/dockerDesktopLinuxEngine",
    "exec", "-i", "supabase_db_nevanta", "psql", "-XqAt",
    "-h", "127.0.0.1", "-U", "supabase_admin", "-d", sys.argv[1],
    "-v", "ON_ERROR_STOP=1",
]

ACTOR = """
BEGIN;
DO $$
DECLARE actor_uid uuid;
BEGIN
  SELECT auth_uid INTO STRICT actor_uid FROM public.nevanta_users WHERE user_id = 'usr-pm-01';
  IF actor_uid IS NULL THEN RAISE EXCEPTION 'Missing synthetic ACT-12 fixture'; END IF;
  PERFORM set_config('request.jwt.claim.sub', actor_uid::text, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
END $$;
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  IF public.auth_nevanta_role() <> 'ACT-12' THEN RAISE EXCEPTION 'ACT-12 fixture required'; END IF;
END $$;
"""


def sql(statement, *, actor=False, allow_duplicate=False):
    if actor:
        statement = ACTOR + statement + "\nCOMMIT;"
    result = subprocess.run(COMMAND, input=statement, text=True, capture_output=True, timeout=30)
    if result.returncode:
        if allow_duplicate and "23505" in result.stderr:
            return {"ok": False, "error_code": "23505"}
        # Do not print raw SQL diagnostics. They can contain fixture values.
        raise RuntimeError("Local SQL failed: " + result.stderr.splitlines()[0].split(":")[0])
    return result.stdout.strip()


def rpc(expression, *, allow_duplicate=False):
    result = sql("\\set VERBOSITY verbose\nSELECT " + expression + ";",
                 actor=True, allow_duplicate=allow_duplicate)
    return result if isinstance(result, dict) else json.loads(result)


def parallel_requests(expressions):
    # Delay the first approval insert so the baseline exposes the overlap.
    gate = subprocess.Popen(COMMAND, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL,
                            stderr=subprocess.DEVNULL, text=True)
    try:
        gate.stdin.write("BEGIN; LOCK TABLE public.approvals IN SHARE MODE; SELECT pg_sleep(4); COMMIT;")
        gate.stdin.close()
        for _ in range(50):
            if sql("SELECT count(*) FROM pg_locks WHERE database = (SELECT oid FROM pg_database "
                   "WHERE datname = current_database()) AND relation = 'public.approvals'::regclass "
                   "AND mode = 'ShareLock' AND granted;") == "1":
                break
            time.sleep(0.03)
        else:
            raise RuntimeError("Could not synchronize the parallel transaction test")
        with ThreadPoolExecutor(max_workers=10) as pool:
            return list(pool.map(rpc, expressions))
    finally:
        if gate.wait(timeout=15):
            raise RuntimeError("Local concurrency gate failed")


if sql("SELECT inet_server_addr() = '127.0.0.1'::inet;") != "t":
    raise SystemExit("Database target must be IPv4 loopback.")

sql("""
INSERT INTO public.applications
  (application_id, person_id, requisition_id, jd_version_id, hub_id, source_channel, status, application_status)
SELECT 'APP-T3-0015', person_id, requisition_id, jd_version_id, hub_id, source_channel, 'OFFER_ACCEPTED', 'OFFER_ACCEPTED'
FROM public.applications WHERE application_id = 'APP-05';
INSERT INTO public.d1_proposals
  (proposal_id, application_id, person_id, customer_id, site_id, hub_id, requisition_id,
   proposed_d1_date, mode, evidence_id, on_behalf_of, intake_channel, recorded_by)
SELECT 'D1P-T3-0015', 'APP-T3-0015', person_id, customer_id, site_id, hub_id, requisition_id,
       proposed_d1_date, 'SINGLE', evidence_id, 'Synthetic T3', intake_channel, recorded_by
FROM public.d1_proposals WHERE proposal_id = 'D1P-05';
""")

results = []


def record(name, passed, detail):
    results.append(passed)
    print(f"{'PASS' if passed else 'FAIL'} {name}: {detail}")


filled_query = "SELECT filled_count FROM public.requisitions WHERE requisition_id = 'REQ-01';"
filled_before = int(sql(filled_query))
parallel_requests([
    f"public.rpc_decide_d1_proposal('D1P-T3-0015', 'APPROVED', '', NULL, 't3-0015-{i}')"
    for i in range(10)
])
roots = int(sql("SELECT count(*) FROM public.placements WHERE application_id='APP-T3-0015' "
                "AND old_placement_id IS NULL;"))
fill_delta = int(sql(filled_query)) - filled_before
record("10 concurrent D1 approvals", roots == fill_delta == 1, f"roots={roots}, filled_delta={fill_delta}")

conclusion_query = "SELECT count(*) FROM public.checkpoint_conclusions WHERE checkpoint_id='CP-05-D30';"
conclusions_before = int(sql(conclusion_query))
parallel_requests([
    "public.rpc_conclude_checkpoint_manual('CP-05-D30','NOT_ACHIEVED','ACHIEVED','Synthetic T3',false)"
] * 10)
added = int(sql(conclusion_query)) - conclusions_before
record("10 concurrent checkpoint conclusions", added == 2, f"new_conclusions={added}")


def charge(direction, beneficiary):
    return rpc(f"public.rpc_create_charge('{direction}','{beneficiary}','Synthetic T3','HUB-DHP',"
               "'PER-01','PLC-01','PLACEMENT','PLC-T3-0015','START_FEE','D1',10000)",
               allow_duplicate=True)


receivable = charge("RECEIVABLE_CUSTOMER", "KH-01")
payable = charge("PAYABLE_PARTNER", "DT-A")
duplicate = charge("PAYABLE_PARTNER", "DT-B")
canonical = sql("SELECT count(*) FROM public.charges WHERE entitlement_key <> "
                "direction || ':' || object_ref_id || ':' || fee_type || ':' || milestone;")
record("direction-specific entitlement and backfill",
       receivable.get("ok") and payable.get("ok") and not duplicate.get("ok") and canonical == "0",
       f"receivable={receivable.get('ok')}, payable={payable.get('ok')}, "
       f"duplicate={duplicate.get('ok')}, legacy_keys={canonical}")

locked = rpc("public.rpc_record_cost('HUB-DHP','KH-01','OTHER','Synthetic T3',10000,"
             "'NEVANTA','EV-D1-01','Q1/2027')")
open_period = rpc("public.rpc_record_cost('HUB-DHP','KH-01','OTHER','Synthetic T3',10000,"
                  "'NEVANTA','EV-D1-01','T3-OPEN')")
record("locked versus open cost period", locked.get("error_code") == "PERIOD_LOCKED" and open_period.get("ok"),
       f"locked={locked.get('ok')}, open={open_period.get('ok')}")

if roots == 1:
    placement = sql("SELECT placement_id FROM public.placements WHERE application_id='APP-T3-0015' "
                    "AND old_placement_id IS NULL;")
    transfer = rpc(f"public.rpc_transfer_placement('{placement}', 'SITE-01', NULL, 'Synthetic T3 transfer')")
    linked = sql("SELECT count(*) FROM public.placements WHERE application_id='APP-T3-0015' "
                 f"AND old_placement_id='{placement}' AND d1_proposal_id='D1P-T3-0015';")
    record("transfer preserves the original placement", transfer.get("ok") and linked == "1",
           f"transfer={transfer.get('ok')}, linked={linked}")

if added == 2:
    replay = rpc("public.rpc_conclude_checkpoint_manual('CP-05-D30','NOT_ACHIEVED','ACHIEVED','Synthetic T3',false)")
    correction = rpc("public.rpc_conclude_checkpoint_manual('CP-05-D30','NOT_ACHIEVED','NOT_ACHIEVED',"
                     "'Synthetic T3 correction',true)")
    total_added = int(sql(conclusion_query)) - conclusions_before
    record("checkpoint replay and legitimate correction",
           replay.get("duplicate") and len(replay.get("conclusion_ids") or []) == 2
           and correction.get("ok") and total_added == 4,
           f"replay={replay.get('duplicate')}, correction={correction.get('ok')}, new_conclusions={total_added}")

raise SystemExit(0 if all(results) else 1)
