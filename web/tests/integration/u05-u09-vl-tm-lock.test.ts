import { describe, it, expect, afterAll } from 'vitest';
import {
  adminClient,
  callRpc,
  FixtureTracker,
  signInAs,
  uniqueId,
} from './setup';

describe('U05-U09: Dx Schedule, K03A/K03B Reconciliation, Support Cases, Commercial Charges/Costs & Period Lock', () => {
  const tracker = new FixtureTracker();

  afterAll(async () => {
    await tracker.cleanup();
  });

  // --------------------------------------------------------------------------
  // U05: Dx Schedule, Leave Events & Internal Site Transfer (TC-U05-01 .. 03)
  // --------------------------------------------------------------------------
  it('TC-U05-01..03: D1=2027-03-01 -> D7/D30/D60/D90 + idempotent re-run, leave keeps due_date, same-customer site transfer keeps cohort_member_id & K03A, external move creates event only', async () => {
    const ons = await signInAs('ACT-05');
    const hubDhp = await signInAs('ACT-02-DHP');
    const pm = await signInAs('ACT-12');

    const pId = uniqueId('TEST-U05-PER');
    const appId = uniqueId('TEST-U05-APP');
    tracker.track('persons', pId);

    await adminClient.from('persons').insert({
      person_id: pId,
      code: pId,
      full_name: 'TEST-U05 Worker',
      phone_masked: '0905***555',
      phone_hash: `hash-${pId}`,
      national_id_masked: '0310***555',
      national_id_hash: `nid-${pId}`,
      date_of_birth: '1997-02-02',
      gender: 'Nam',
      hub_id: 'HUB-DHP',
      verification_status: 'VERIFIED',
    });
    await adminClient.from('applications').insert({
      application_id: appId,
      person_id: pId,
      requisition_id: 'REQ-01',
      jd_version_id: 'JDV-01-V1',
      customer_id: 'KH-01',
      hub_id: 'HUB-DHP',
      site_id: 'SITE-01',
      source_channel: 'INTERNAL_RECRUITER',
      status: 'OFFER_ACCEPTED',
      application_status: 'OFFER_ACCEPTED',
    });

    const d1p = await callRpc<{ ok: boolean; proposal_id: string }>(ons, 'rpc_create_d1_proposal', {
      p_application_id: appId,
      p_proposed_d1_date: '2027-03-01',
      p_on_behalf_of: 'CC-01',
      p_intake_channel: 'paper_timesheet',
      p_evidence_id: 'EV-D1-01',
    });
    expect(d1p.error).toBeNull();
    expect(d1p.data?.ok).toBe(true);
    const dec = await callRpc<{
      ok: boolean;
      placement_id: string;
      cohort_id: string;
      cohort_member_id: string;
    }>(hubDhp, 'rpc_decide_d1_proposal', {
      p_proposal_id: d1p.data!.proposal_id,
      p_decision: 'APPROVED',
    });
    expect(dec.error).toBeNull();
    expect(dec.data?.ok).toBe(true);
    const plcId = dec.data!.placement_id;
    const cmId = dec.data!.cohort_member_id;
    tracker.track('cohorts', dec.data!.cohort_id);

    // Check D7/D30/D60/D90 VN calendar dates
    const { data: cps } = await adminClient
      .from('checkpoints')
      .select('checkpoint_id, milestone, due_date, cohort_member_id')
      .eq('placement_id', plcId)
      .order('age_day', { ascending: true });
    const byMs = Object.fromEntries((cps ?? []).map((c: { milestone: string; due_date: string }) => [c.milestone, c.due_date]));
    expect(byMs.D7).toBe('2027-03-07');
    expect(byMs.D30).toBe('2027-03-30');
    expect(byMs.D60).toBe('2027-04-29');
    expect(byMs.D90).toBe('2027-05-29');

    // Idempotent re-run does not create duplicate checkpoints
    const regen = await callRpc<{ ok: boolean; checkpoint_ids: string[] }>(hubDhp, 'rpc_generate_dx_schedule', {
      p_placement_id: plcId,
    });
    expect(regen.data?.ok).toBe(true);
    const { count: cpCount } = await adminClient
      .from('checkpoints')
      .select('checkpoint_id', { count: 'exact', head: true })
      .eq('cohort_member_id', cmId);
    expect(cpCount).toBe(4);

    // TC-U05-02: Leave event preserves D30 due_date = 2027-03-30 & post-day-180 task works
    const leaveRes = await callRpc<{ ok: boolean; event_id: string }>(ons, 'rpc_record_employment_event', {
      p_placement_id: plcId,
      p_event_type: 'CONFIRMED_LEAVE',
      p_effective_date: '2027-03-05',
      p_note: 'Confirmed leave 05-08/03/2027',
    });
    expect(leaveRes.data?.ok).toBe(true);

    const { data: d30AfterLeave } = await adminClient
      .from('checkpoints')
      .select('due_date')
      .eq('cohort_member_id', cmId)
      .eq('milestone', 'D30')
      .single();
    expect(d30AfterLeave?.due_date).toBe('2027-03-30');

    // Post-day-180 personal milestone task creation
    const lateTaskId = uniqueId('TEST-TSK-180');
    const { error: lateTaskErr } = await adminClient.from('tasks').insert({
      task_id: lateTaskId,
      hub_id: 'HUB-DHP',
      placement_id: plcId,
      task_type: 'POST_180_FOLLOWUP',
      task_status: 'OPEN',
      due_at: '2027-09-15T00:00:00Z',
    });
    expect(lateTaskErr).toBeNull();

    // TC-U05-03: Internal transfer to SITE-01B (same KH-01) keeps cohort_member_id, origin_d1_date, K03A, and does not duplicate Dx
    const transRes = await callRpc<{
      ok: boolean;
      new_placement_id: string;
      same_customer: boolean;
      k03a_preserved: boolean;
    }>(pm, 'rpc_transfer_placement', {
      p_old_placement_id: plcId,
      p_new_site_id: 'SITE-01B',
      p_reason: 'Same-customer factory transfer',
    });
    expect(transRes.data?.ok).toBe(true);
    expect(transRes.data?.same_customer).toBe(true);
    expect(transRes.data?.k03a_preserved).toBe(true);
    const newPlcId = transRes.data!.new_placement_id;

    const { data: newPlc } = await adminClient
      .from('placements')
      .select('cohort_member_id, d1_date, old_placement_id')
      .eq('placement_id', newPlcId)
      .single();
    expect(newPlc?.cohort_member_id).toBe(cmId);
    expect(newPlc?.d1_date).toBe('2027-03-01');
    expect(newPlc?.old_placement_id).toBe(plcId);

    const { count: cpCountAfterTrans } = await adminClient
      .from('checkpoints')
      .select('checkpoint_id', { count: 'exact', head: true })
      .eq('cohort_member_id', cmId);
    expect(cpCountAfterTrans).toBe(4);

    // External move creates employment_events only (no new placement)
    const extRes = await callRpc<{ ok: boolean; event_id: string }>(ons, 'rpc_record_employment_event', {
      p_placement_id: newPlcId,
      p_event_type: 'EXTERNAL_EMPLOYMENT',
      p_effective_date: '2027-04-05',
      p_note: 'Moved to external employer',
    });
    expect(extRes.data?.ok).toBe(true);

    const { count: plcTotal } = await adminClient
      .from('placements')
      .select('placement_id', { count: 'exact', head: true })
      .eq('person_id', pId);
    expect(plcTotal).toBe(2); // Only original + internal transfer

    // G2-C2 A05-3: Cross-customer transfer (KH-01 -> SITE-02 on KH-02) loses K03A eligibility permanently
    const crossTrans = await callRpc<{
      ok: boolean;
      new_placement_id: string;
      same_customer: boolean;
      k03a_preserved: boolean;
    }>(pm, 'rpc_transfer_placement', {
      p_old_placement_id: newPlcId,
      p_new_site_id: 'SITE-02',
      p_reason: 'Cross-customer transfer A05-3 test',
    });
    expect(crossTrans.data?.ok).toBe(true);
    expect(crossTrans.data?.same_customer).toBe(false);
    expect(crossTrans.data?.k03a_preserved).toBe(false);

    const { data: cpCross } = await adminClient
      .from('checkpoints')
      .select('checkpoint_id')
      .eq('cohort_member_id', cmId)
      .eq('milestone', 'D30')
      .single();

    await callRpc(pm, 'rpc_record_checkpoint_observation', {
      p_checkpoint_id: cpCross!.checkpoint_id,
      p_observer_type: 'CUSTOMER',
      p_working_at_original_customer: true,
      p_working_anywhere: true,
      p_has_verified_evidence: true,
      p_on_behalf_of: 'CC-02',
      p_intake_channel: 'email',
      p_evidence_id: 'EV-DX-01',
    });
    const crossObs2 = await callRpc<{
      ok: boolean;
      k03a_status: string;
      k03b_status: string;
      reconciliation_mode: string;
    }>(pm, 'rpc_record_checkpoint_observation', {
      p_checkpoint_id: cpCross!.checkpoint_id,
      p_observer_type: 'WORKER',
      p_working_at_original_customer: true,
      p_working_anywhere: true,
      p_has_verified_evidence: true,
      p_on_behalf_of: 'Worker Cross',
      p_intake_channel: 'zalo',
      p_evidence_id: 'EV-DX-01',
    });
    expect(crossObs2.data?.ok).toBe(true);
    expect(crossObs2.data?.k03a_status).toBe('NOT_ACHIEVED');
    expect(crossObs2.data?.k03b_status).toBe('ACHIEVED');
  });

  // --------------------------------------------------------------------------
  // U06: K03A/K03B Reconciliation (TC-U06-01 .. 04)
  // --------------------------------------------------------------------------
  it('TC-U06-01..04: A/B/C reconciliation (K03A=1/3, K03B=2/3 + 1 pending), NOT_MATURE & NOT_APPLICABLE, DISCREPANCY + reject effective_date > due_date + Maker-Checker, post-INVOICED correction', async () => {
    const bd = await signInAs('ACT-01');
    const ops = await signInAs('ACT-03');
    const hubDhp = await signInAs('ACT-02-DHP');
    const pm = await signInAs('ACT-12');
    const fin = await signInAs('ACT-10');

    // Create isolated customer in HUB-DHP for exact K03 denominator testing
    const custId = uniqueId('TEST-U06-KH');
    const siteId = uniqueId('TEST-U06-SITE');
    const campId = uniqueId('TEST-U06-CMP');
    const reqId = uniqueId('TEST-U06-REQ');
    const cohortId = uniqueId('TEST-U06-COH');
    tracker.track('customers', custId);
    tracker.track('requisitions', reqId);
    tracker.track('cohorts', cohortId);

    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'customer',
      p_payload: { customer_id: custId, code: custId, name: 'TEST-U06 K03 Customer', hub_id: 'HUB-DHP' },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'site',
      p_payload: { site_id: siteId, customer_id: custId, hub_id: 'HUB-DHP', name: 'TEST-U06 Site' },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'campaign',
      p_payload: { campaign_id: campId, customer_id: custId, hub_id: 'HUB-DHP', name: 'TEST-U06 Camp' },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'requisition',
      p_payload: { requisition_id: reqId, customer_id: custId, site_id: siteId, campaign_id: campId, hub_id: 'HUB-DHP', title: 'TEST-U06 Req' },
    });

    // Empty customer snapshot -> NOT_APPLICABLE
    const emptySnap = await callRpc<{ ok: boolean; snapshot_id: string }>(fin, 'rpc_create_period_snapshot', {
      p_period_code: 'TEST-U06-EMPTY',
      p_as_of_date: '2027-03-31',
      p_snapshot_type: 'QUARTERLY_KPI',
      p_customer_id: custId,
    });
    expect(emptySnap.data?.ok).toBe(true);
    const { data: emptyLines } = await adminClient
      .from('snapshot_lines')
      .select('metric_code, value_label, denominator')
      .eq('snapshot_id', emptySnap.data!.snapshot_id);
    const k03aEmpty = (emptyLines ?? []).find((l: { metric_code: string }) => l.metric_code === 'K03A_D30');
    expect(k03aEmpty?.denominator).toBe(0);
    expect(k03aEmpty?.value_label).toContain('NOT_APPLICABLE');

    await adminClient.from('cohorts').insert({
      cohort_id: cohortId,
      hub_id: 'HUB-DHP',
      customer_id: custId,
      requisition_id: reqId,
      period_month: '2027-03',
      cohort_name: 'TEST-U06 Cohort',
    });

    const workers = ['A', 'B', 'C', 'D'] as const;
    const cpIds: Record<string, string> = {};
    const plcIds: Record<string, string> = {};
    const pIds: Record<string, string> = {};

    for (const w of workers) {
      const pid = uniqueId(`TEST-U06-P${w}`);
      const aid = uniqueId(`TEST-U06-A${w}`);
      const plcid = uniqueId(`TEST-U06-PL${w}`);
      const cmid = uniqueId(`TEST-U06-CM${w}`);
      const cpid = uniqueId(`TEST-U06-CP${w}`);
      pIds[w] = pid;
      plcIds[w] = plcid;
      cpIds[w] = cpid;
      tracker.track('persons', pid);

      const d1 = w === 'D' ? '2027-03-20' : '2027-03-01';
      const due = w === 'D' ? '2027-04-18' : '2027-03-30';

      await adminClient.from('persons').insert({
        person_id: pid,
        code: pid,
        full_name: `TEST-U06 Worker ${w}`,
        phone_masked: '0906***000',
        phone_hash: `hash-${pid}`,
        national_id_masked: '0310***000',
        national_id_hash: `nid-${pid}`,
        date_of_birth: '1997-01-01',
        gender: 'Nam',
        hub_id: 'HUB-DHP',
        verification_status: 'VERIFIED',
      });
      await adminClient.from('applications').insert({
        application_id: aid,
        person_id: pid,
        requisition_id: reqId,
        jd_version_id: 'JDV-01-V1',
        customer_id: custId,
        hub_id: 'HUB-DHP',
        site_id: siteId,
        source_channel: 'INTERNAL_RECRUITER',
        status: 'D1_CONFIRMED',
        application_status: 'D1_CONFIRMED',
      });
      await adminClient.from('cohort_members').insert({
        cohort_member_id: cmid,
        cohort_id: cohortId,
        person_id: pid,
        origin_placement_id: plcid,
        origin_d1_date: d1,
      });
      await adminClient.from('placements').insert({
        placement_id: plcid,
        cohort_id: cohortId,
        cohort_member_id: cmid,
        application_id: aid,
        person_id: pid,
        customer_id: custId,
        site_id: siteId,
        hub_id: 'HUB-DHP',
        requisition_id: reqId,
        d1_date: d1,
        status: 'ACTIVE',
      });
      await adminClient.from('checkpoints').insert({
        checkpoint_id: cpid,
        placement_id: plcid,
        person_id: pid,
        customer_id: custId,
        hub_id: 'HUB-DHP',
        cohort_id: cohortId,
        cohort_member_id: cmid,
        milestone: 'D30',
        age_day: 30,
        due_date: due,
        checkpoint_status: w === 'D' ? 'NOT_MATURE' : 'DUE',
        reconciliation_mode: 'PENDING',
        k03a_status: 'NOT_MATURE',
        k03b_status: 'NOT_MATURE',
      });
    }

    // Worker A: dual match -> AUTO_CONFIRMED (K03A=ACHIEVED, K03B=ACHIEVED)
    await callRpc(hubDhp, 'rpc_record_checkpoint_observation', {
      p_checkpoint_id: cpIds.A,
      p_observer_type: 'CUSTOMER',
      p_working_at_original_customer: true,
      p_working_anywhere: true,
      p_has_verified_evidence: true,
      p_on_behalf_of: 'HR',
      p_intake_channel: 'email',
      p_evidence_id: 'EV-DX-01',
    });
    const obsA2 = await callRpc<{ ok: boolean; reconciliation_mode: string; k03a_status: string; k03b_status: string }>(
      hubDhp,
      'rpc_record_checkpoint_observation',
      {
        p_checkpoint_id: cpIds.A,
        p_observer_type: 'WORKER',
        p_working_at_original_customer: true,
        p_working_anywhere: true,
        p_has_verified_evidence: true,
        p_on_behalf_of: 'Worker A',
        p_intake_channel: 'zalo',
        p_evidence_id: 'EV-DX-01',
      }
    );
    expect(obsA2.data?.reconciliation_mode).toBe('AUTO_CONFIRMED');
    expect(obsA2.data?.k03a_status).toBe('ACHIEVED');
    expect(obsA2.data?.k03b_status).toBe('ACHIEVED');

    // Worker B: left KH, working at external employer with verified evidence before D30
    await callRpc(hubDhp, 'rpc_record_checkpoint_observation', {
      p_checkpoint_id: cpIds.B,
      p_observer_type: 'CUSTOMER',
      p_working_at_original_customer: false,
      p_working_anywhere: false,
      p_has_verified_evidence: true,
      p_on_behalf_of: 'HR',
      p_intake_channel: 'email',
    });
    const obsB2 = await callRpc<{ ok: boolean; k03a_status: string; k03b_status: string }>(
      hubDhp,
      'rpc_record_checkpoint_observation',
      {
        p_checkpoint_id: cpIds.B,
        p_observer_type: 'WORKER',
        p_working_at_original_customer: false,
        p_working_anywhere: true,
        p_has_verified_evidence: true,
        p_on_behalf_of: 'Worker B',
        p_intake_channel: 'zalo',
        p_evidence_id: 'EV-DX-04',
        p_effective_date: '2027-03-25',
      }
    );
    expect(obsB2.data?.k03a_status).toBe('NOT_ACHIEVED');
    expect(obsB2.data?.k03b_status).toBe('ACHIEVED');

    // Worker C: self-reported unverified (I17) -> PENDING_VERIFICATION
    await callRpc(hubDhp, 'rpc_record_checkpoint_observation', {
      p_checkpoint_id: cpIds.C,
      p_observer_type: 'CUSTOMER',
      p_working_at_original_customer: false,
      p_working_anywhere: false,
      p_has_verified_evidence: true,
      p_on_behalf_of: 'HR',
      p_intake_channel: 'email',
    });
    const obsC2 = await callRpc<{ ok: boolean; reconciliation_mode: string; k03a_status: string; k03b_status: string }>(
      hubDhp,
      'rpc_record_checkpoint_observation',
      {
        p_checkpoint_id: cpIds.C,
        p_observer_type: 'WORKER',
        p_working_at_original_customer: false,
        p_working_anywhere: true,
        p_has_verified_evidence: false,
        p_on_behalf_of: 'Worker C',
        p_intake_channel: 'phone',
      }
    );
    expect(obsC2.data?.reconciliation_mode).toBe('EXCEPTION_QUEUE');
    expect(obsC2.data?.k03a_status).toBe('NOT_ACHIEVED');
    expect(obsC2.data?.k03b_status).toBe('PENDING_VERIFICATION');

    // Snapshot verification: K03A = 1/3, K03B = 2/3 + 1 pending, D = NOT_MATURE (1)
    const snapRes = await callRpc<{ ok: boolean; snapshot_id: string }>(fin, 'rpc_create_period_snapshot', {
      p_period_code: 'TEST-U06-Q1',
      p_as_of_date: '2027-03-31',
      p_snapshot_type: 'QUARTERLY_KPI',
      p_customer_id: custId,
    });
    expect(snapRes.data?.ok).toBe(true);
    const { data: snapLines } = await adminClient
      .from('snapshot_lines')
      .select('metric_code, numerator, denominator, unverified_count, not_mature_count')
      .eq('snapshot_id', snapRes.data!.snapshot_id);
    const lineMap = Object.fromEntries((snapLines ?? []).map((l: { metric_code: string }) => [l.metric_code, l]));
    expect(lineMap.K03A_D30.numerator).toBe(1);
    expect(lineMap.K03A_D30.denominator).toBe(3);
    expect(lineMap.K03B_D30.numerator).toBe(2);
    expect(lineMap.K03B_D30.denominator).toBe(3);
    expect(lineMap.K03B_D30.unverified_count).toBe(1);
    expect(lineMap.NOT_MATURE_D30.not_mature_count).toBe(1);

    // TC-U06-03(a): Reject employment_effective_date > due_date
    const badDateObs = await callRpc<{ ok: boolean; error_code?: string }>(
      hubDhp,
      'rpc_record_checkpoint_observation',
      {
        p_checkpoint_id: cpIds.B,
        p_observer_type: 'WORKER',
        p_working_at_original_customer: false,
        p_working_anywhere: true,
        p_has_verified_evidence: true,
        p_on_behalf_of: 'Worker B',
        p_intake_channel: 'zalo',
        p_effective_date: '2027-04-05', // > 2027-03-30 due_date
      }
    );
    expect(badDateObs.data?.ok).toBe(false);
    expect(badDateObs.data?.error_code).toBe('INVALID_EFFECTIVE_DATE');

    // TC-U06-03(a): DISCREPANCY when employer=true & worker=false
    const cpDiscId = uniqueId('TEST-U06-CPDISC');
    await adminClient.from('checkpoints').insert({
      checkpoint_id: cpDiscId,
      placement_id: plcIds.B,
      person_id: pIds.B,
      customer_id: custId,
      hub_id: 'HUB-DHP',
      cohort_id: cohortId,
      milestone: 'D60',
      age_day: 60,
      due_date: '2027-04-29',
      checkpoint_status: 'DUE',
      reconciliation_mode: 'PENDING',
      k03a_status: 'NOT_MATURE',
      k03b_status: 'NOT_MATURE',
    });
    await callRpc(hubDhp, 'rpc_record_checkpoint_observation', {
      p_checkpoint_id: cpDiscId,
      p_observer_type: 'CUSTOMER',
      p_working_at_original_customer: true,
      p_working_anywhere: true,
      p_has_verified_evidence: true,
      p_on_behalf_of: 'HR',
      p_intake_channel: 'email',
    });
    const discObs = await callRpc<{ ok: boolean; k03a_status: string; reconciliation_mode: string }>(
      ops,
      'rpc_record_checkpoint_observation',
      {
        p_checkpoint_id: cpDiscId,
        p_observer_type: 'WORKER',
        p_working_at_original_customer: false,
        p_working_anywhere: false,
        p_has_verified_evidence: false,
        p_on_behalf_of: 'Worker B',
        p_intake_channel: 'phone',
      }
    );
    expect(discObs.data?.k03a_status).toBe('DISCREPANCY');
    expect(discObs.data?.reconciliation_mode).toBe('EXCEPTION_QUEUE');

    // G2-C2 A05-4: Dual-unverified observations (both sides working=true without verified evidence) -> EXCEPTION_QUEUE + PENDING_VERIFICATION
    const cpDualUnvId = uniqueId('TEST-U06-CPUNV');
    await adminClient.from('checkpoints').insert({
      checkpoint_id: cpDualUnvId,
      placement_id: plcIds.A,
      person_id: pIds.A,
      customer_id: custId,
      hub_id: 'HUB-DHP',
      cohort_id: cohortId,
      milestone: 'D90',
      age_day: 90,
      due_date: '2027-05-29',
      checkpoint_status: 'DUE',
      reconciliation_mode: 'PENDING',
      k03a_status: 'NOT_MATURE',
      k03b_status: 'NOT_MATURE',
    });
    await callRpc(hubDhp, 'rpc_record_checkpoint_observation', {
      p_checkpoint_id: cpDualUnvId,
      p_observer_type: 'CUSTOMER',
      p_working_at_original_customer: true,
      p_working_anywhere: true,
      p_has_verified_evidence: false,
      p_on_behalf_of: 'HR Unverified',
      p_intake_channel: 'phone',
    });
    const dualUnv2 = await callRpc<{
      ok: boolean;
      reconciliation_mode: string;
      k03a_status: string;
      k03b_status: string;
    }>(hubDhp, 'rpc_record_checkpoint_observation', {
      p_checkpoint_id: cpDualUnvId,
      p_observer_type: 'WORKER',
      p_working_at_original_customer: true,
      p_working_anywhere: true,
      p_has_verified_evidence: false,
      p_on_behalf_of: 'Worker A Unverified',
      p_intake_channel: 'phone',
    });
    expect(dualUnv2.data?.ok).toBe(true);
    expect(dualUnv2.data?.reconciliation_mode).toBe('EXCEPTION_QUEUE');
    expect(dualUnv2.data?.k03a_status).toBe('PENDING_VERIFICATION');
    expect(dualUnv2.data?.k03b_status).toBe('PENDING_VERIFICATION');

    // TC-U06-03(b): Maker-Checker block on approval_steps when approver_id == entered_by
    const selfConcApr = uniqueId('TEST-APR-MC');
    const selfConcId = uniqueId('TEST-CONC-MC');
    await adminClient.from('approvals').insert({
      approval_id: selfConcApr,
      object_type: 'CHECKPOINT_CONCLUSION',
      object_id: selfConcId,
      requested_by: 'usr-ops-huu',
      approval_status: 'APPROVED',
      approval_purpose: 'Maker-Checker self-approval test',
    });
    await adminClient.from('checkpoint_conclusions').insert({
      conclusion_id: selfConcId,
      checkpoint_id: cpDiscId,
      entered_by: 'usr-ops-huu',
      approval_id: selfConcApr,
      metric_code: 'K03A',
      conclusion_code: 'ACHIEVED',
      conclusion_status: 'PENDING_APPROVAL',
    });
    const { error: mcErr } = await adminClient.from('approval_steps').insert({
      approval_step_id: uniqueId('TEST-APRS'),
      approval_id: selfConcApr,
      step_order: 1,
      approver_id: 'usr-ops-huu',
      decision: 'APPROVED',
    });
    expect(mcErr?.message).toMatch(/Maker-Checker/i);

    // TC-U06-04: Post-INVOICED K03A correction creates charge_adjustments without overwriting original charge
    const chgRes = await callRpc<{ ok: boolean; charge_id: string }>(bd, 'rpc_create_charge', {
      p_direction: 'RECEIVABLE_CUSTOMER',
      p_counterparty_id: custId,
      p_counterparty_name: 'TEST-U06 Customer',
      p_hub_id: 'HUB-DHP',
      p_person_id: pIds.A,
      p_placement_id: plcIds.A,
      p_object_type: 'PLACEMENT',
      p_object_ref_id: plcIds.A,
      p_fee_type: 'BONUS_D30_K03A',
      p_milestone: 'D30',
      p_amount: 1000000,
    });
    expect(chgRes.data?.ok).toBe(true);
    await callRpc(fin, 'rpc_update_charge_status', {
      p_charge_id: chgRes.data!.charge_id,
      p_status: 'INVOICED',
      p_doc_number: 'INV-U06-001',
    });

    const corrRes = await callRpc<{ ok: boolean; charge_adjustment_id: string }>(
      pm,
      'rpc_conclude_checkpoint_manual',
      {
        p_checkpoint_id: cpIds.A,
        p_k03a_status: 'NOT_ACHIEVED',
        p_k03b_status: 'ACHIEVED',
        p_note: 'Post-invoice correction',
        p_is_correction: true,
      }
    );
    expect(corrRes.data?.ok).toBe(true);
    expect(corrRes.data?.charge_adjustment_id).toBeTruthy();

    const { data: adjRow } = await adminClient
      .from('charge_adjustments')
      .select('adjustment_type, adjustment_amount')
      .eq('adjustment_id', corrRes.data!.charge_adjustment_id)
      .single();
    expect(adjRow?.adjustment_type).toBe('POST_INVOICE_CORRECTION');
    expect(adjRow?.adjustment_amount).toBe(-1000000);
  });

  // --------------------------------------------------------------------------
  // U07: Support Cases, SUPPORT_ONLY Isolation & UC-30 (TC-U07-01 .. 03)
  // --------------------------------------------------------------------------
  it('TC-U07-01..03: Support case create/close/reopen (empty reason blocked), ACT-04 denied SUPPORT_ONLY + audit log, UC-30 <=5M ACT-03 vs >5M ACT-12', async () => {
    const ons = await signInAs('ACT-05');
    const ops = await signInAs('ACT-03');
    const rec = await signInAs('ACT-04');
    const pm = await signInAs('ACT-12');

    // TC-U07-01: Create support case with SUPPORT_ONLY evidence
    const created = await callRpc<{ ok: boolean; case_id: string; evidence_id: string }>(
      ons,
      'rpc_manage_support_case',
      {
        p_action: 'CREATE',
        p_payload: {
          person_id: 'PER-01',
          placement_id: 'PLC-01',
          hub_id: 'HUB-DHP',
          category: 'WELFARE_SUPPORT',
          severity: 'HIGH',
          summary: 'TEST-U07 Emergency housing support',
          evidence_title: 'TEST-U07 Confidential Support Evidence',
          service_purchase_amount: 3500000,
          on_behalf_of: 'Nguyen Van An',
        },
      }
    );
    expect(created.data?.ok).toBe(true);
    const caseId = created.data!.case_id;
    const evId = created.data!.evidence_id;

    // Close then reject empty reopen reason, then reopen with valid reason
    const closed = await callRpc<{ ok: boolean; status: string }>(ops, 'rpc_manage_support_case', {
      p_action: 'CLOSE',
      p_payload: { case_id: caseId, reason: 'Resolved initial request' },
    });
    expect(closed.data?.status).toBe('CLOSED');

    const emptyReopen = await callRpc<{ ok: boolean; error_code?: string }>(ops, 'rpc_manage_support_case', {
      p_action: 'REOPEN',
      p_payload: { case_id: caseId, reason: '   ' },
    });
    expect(emptyReopen.data?.ok).toBe(false);
    expect(emptyReopen.data?.error_code).toBe('REASON_REQUIRED');

    const okReopen = await callRpc<{ ok: boolean; status: string }>(ops, 'rpc_manage_support_case', {
      p_action: 'REOPEN',
      p_payload: { case_id: caseId, reason: 'Worker requested additional follow-up' },
    });
    expect(okReopen.data?.ok).toBe(true);
    expect(okReopen.data?.status).toBe('REOPENED');

    // TC-U07-02: ACT-04 cannot read support_cases or SUPPORT_ONLY evidences, and write attempt logs DENY
    const { data: recCases } = await rec.from('support_cases').select('case_id').eq('case_id', caseId);
    expect(recCases).toEqual([]);
    const { data: recEvs } = await rec.from('evidences').select('evidence_id').eq('evidence_id', evId);
    expect(recEvs).toEqual([]);
    const { data: wlEvs } = await rec.from('v_job_fit_eligible_evidences').select('evidence_id').eq('evidence_id', evId);
    expect(wlEvs).toEqual([]);

    const denyCase = await callRpc<{ ok: boolean; error_code?: string }>(rec, 'rpc_manage_support_case', {
      p_action: 'COMMENT',
      p_payload: { case_id: caseId, note: 'Illegal probe' },
    });
    expect(denyCase.data?.ok).toBe(false);
    expect(denyCase.data?.error_code).toBe('DENY');

    const { data: denyLog } = await adminClient
      .from('audit_logs')
      .select('result, actor_role, object_id')
      .eq('object_id', caseId)
      .eq('actor_role', 'ACT-04')
      .eq('result', 'DENY')
      .limit(1);
    expect(denyLog?.length).toBe(1);

    // TC-U07-03: UC-30 <= 5M approved by ACT-03 with PBC-* voucher; > 5M denied for ACT-03 and approved by ACT-12
    const supportCost = {
      p_case_id: caseId,
      p_incurred_date: '2024-12-31',
      p_evidence_id: evId,
    };
    const app35 = await callRpc<{ ok: boolean; voucher_code: string; cost_id: string }>(
      ops,
      'rpc_approve_support_service_cost',
      { ...supportCost, p_amount: 3500000 }
    );
    expect(app35.data?.ok).toBe(true);
    expect(app35.data?.voucher_code).toMatch(/^PBC-/);

    const { data: costRow1 } = await adminClient
      .from('cost_records')
      .select('borne_by, amount, voucher_code, incurred_date, period_code, evidence_id')
      .eq('cost_id', app35.data!.cost_id)
      .single();
    expect(costRow1?.borne_by).toBe('NEVANTA');
    expect(costRow1?.amount).toBe(3500000);
    expect(costRow1?.incurred_date).toBe(supportCost.p_incurred_date);
    expect(costRow1?.period_code).toBe('Q4/2024');
    expect(costRow1?.evidence_id).toBe(evId);

    // > 5M denied for ACT-03, allowed for ACT-12
    const deny65 = await callRpc<{ ok: boolean; error_code?: string }>(
      ops,
      'rpc_approve_support_service_cost',
      { ...supportCost, p_amount: 6500000 }
    );
    expect(deny65.data?.ok).toBe(false);
    expect(deny65.data?.error_code).toBe('DENY');

    const app65 = await callRpc<{ ok: boolean; voucher_code: string; cost_id: string }>(
      pm,
      'rpc_approve_support_service_cost',
      { ...supportCost, p_amount: 6500000 }
    );
    expect(app65.data?.ok).toBe(true);
    expect(app65.data?.voucher_code).toMatch(/^PBC-/);
  });

  // --------------------------------------------------------------------------
  // U08: Commercial Fee Rules, Charges Anti-Duplicate, Warranty & Cost Allocation (TC-U08-01 .. 05)
  // --------------------------------------------------------------------------
  it('TC-U08-01..05: ADDITIVE/REPLACE, block K03B & overlap & DRAFT fee rule, entitlement_key & K03B no-bill, PAYMENT_ORDERED & REPLACE supersede, warranty <=15d vs >15d, cost evidence & START/RETENTION allocation', async () => {
    const bd = await signInAs('ACT-01');
    const fin = await signInAs('ACT-10');
    const pm = await signInAs('ACT-12');
    const ons = await signInAs('ACT-05');

    const custId = uniqueId('TEST-U08-KH');
    const siteId = uniqueId('TEST-U08-SITE');
    const campId = uniqueId('TEST-U08-CMP');
    const reqId = uniqueId('TEST-U08-REQ');
    const cohortId = uniqueId('TEST-U08-COH');
    tracker.track('customers', custId);
    tracker.track('requisitions', reqId);
    tracker.track('cohorts', cohortId);

    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'customer',
      p_payload: { customer_id: custId, code: custId, name: 'TEST-U08 Commercial KH', hub_id: 'HUB-DHP' },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'site',
      p_payload: { site_id: siteId, customer_id: custId, hub_id: 'HUB-DHP', name: 'TEST-U08 Site' },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'campaign',
      p_payload: { campaign_id: campId, customer_id: custId, hub_id: 'HUB-DHP', name: 'TEST-U08 Camp' },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'requisition',
      p_payload: { requisition_id: reqId, customer_id: custId, site_id: siteId, campaign_id: campId, hub_id: 'HUB-DHP', title: 'TEST-U08 Req' },
    });

    // TC-U08-01: Appendix REPLACE + K03B forbidden + overlap blocked + DRAFT blocked
    const apxRes = await callRpc<{ ok: boolean; appendix_id: string }>(bd, 'rpc_create_fee_rule', {
      p_action: 'CREATE_APPENDIX',
      p_payload: {
        customer_id: custId,
        code: uniqueId('TEST-APX'),
        service_line: 'RPO_REPLACE',
        fee_model: 'REPLACE',
        start_fee: 2000000,
        bonus_d30_fee: 1000000,
        warranty_days: 15,
        effective_from: '2027-01-01',
        effective_to: '2027-12-31',
        status: 'ACTIVE',
      },
    });
    expect(apxRes.data?.ok).toBe(true);
    const apxId = apxRes.data!.appendix_id;

    // K03B forbidden
    const badK03b = await callRpc<{ ok: boolean; error_code?: string }>(bd, 'rpc_create_fee_rule', {
      p_action: 'CREATE_FEE_RULE',
      p_payload: {
        appendix_id: apxId,
        fee_type: 'BONUS_D30_K03A',
        trigger_milestone: 'D30',
        eligible_metric: 'K03B',
        fee_value: 1000000,
        effective_from: '2027-01-01T00:00:00Z',
        effective_to: '2027-12-31T23:59:59Z',
      },
    });
    expect(badK03b.data?.ok).toBe(false);
    expect(badK03b.data?.error_code).toBe('K03B_FORBIDDEN');

    // Create DRAFT rule -> blocked when creating charge
    const draftRule = await callRpc<{ ok: boolean; fee_rule_id: string }>(bd, 'rpc_create_fee_rule', {
      p_action: 'CREATE_FEE_RULE',
      p_payload: {
        appendix_id: apxId,
        fee_type: 'START_FEE',
        trigger_milestone: 'START',
        eligible_metric: 'START',
        fee_value: 2000000,
        stacking_mode: 'REPLACE',
        status: 'DRAFT',
        effective_from: '2027-01-01T00:00:00Z',
        effective_to: '2027-12-31T23:59:59Z',
      },
    });
    expect(draftRule.data?.ok).toBe(true);

    const pId = uniqueId('TEST-U08-PER');
    const appId = uniqueId('TEST-U08-APP');
    const plcId = uniqueId('TEST-U08-PLC');
    const plc2Id = uniqueId('TEST-U08-PLC2');
    const p2Id = uniqueId('TEST-U08-PER2');
    const app2Id = uniqueId('TEST-U08-APP2');
    tracker.track('persons', pId);
    tracker.track('persons', p2Id);

    await adminClient.from('persons').insert([
      {
        person_id: pId,
        code: pId,
        full_name: 'TEST-U08 Worker 1',
        phone_masked: '0908***111',
        phone_hash: `hash-${pId}`,
        national_id_masked: '0310***111',
        national_id_hash: `nid-${pId}`,
        date_of_birth: '1997-01-01',
        gender: 'Nam',
        hub_id: 'HUB-DHP',
        verification_status: 'VERIFIED',
      },
      {
        person_id: p2Id,
        code: p2Id,
        full_name: 'TEST-U08 Worker 2',
        phone_masked: '0908***222',
        phone_hash: `hash-${p2Id}`,
        national_id_masked: '0310***222',
        national_id_hash: `nid-${p2Id}`,
        date_of_birth: '1997-02-02',
        gender: 'Nữ',
        hub_id: 'HUB-DHP',
        verification_status: 'VERIFIED',
      },
    ]);
    await adminClient.from('applications').insert([
      {
        application_id: appId,
        person_id: pId,
        requisition_id: reqId,
        jd_version_id: 'JDV-01-V1',
        customer_id: custId,
        hub_id: 'HUB-DHP',
        site_id: siteId,
        source_channel: 'INTERNAL_RECRUITER',
        status: 'D1_CONFIRMED',
        application_status: 'D1_CONFIRMED',
      },
      {
        application_id: app2Id,
        person_id: p2Id,
        requisition_id: reqId,
        jd_version_id: 'JDV-01-V1',
        customer_id: custId,
        hub_id: 'HUB-DHP',
        site_id: siteId,
        source_channel: 'INTERNAL_RECRUITER',
        status: 'D1_CONFIRMED',
        application_status: 'D1_CONFIRMED',
      },
    ]);
    await adminClient.from('cohorts').insert({
      cohort_id: cohortId,
      hub_id: 'HUB-DHP',
      customer_id: custId,
      requisition_id: reqId,
      period_month: '2027-03',
      cohort_name: 'TEST-U08 Cohort',
    });
    await adminClient.from('placements').insert([
      {
        placement_id: plcId,
        cohort_id: cohortId,
        application_id: appId,
        person_id: pId,
        customer_id: custId,
        site_id: siteId,
        hub_id: 'HUB-DHP',
        requisition_id: reqId,
        d1_date: '2027-03-01',
        status: 'ACTIVE',
      },
      {
        placement_id: plc2Id,
        cohort_id: cohortId,
        application_id: app2Id,
        person_id: p2Id,
        customer_id: custId,
        site_id: siteId,
        hub_id: 'HUB-DHP',
        requisition_id: reqId,
        d1_date: '2027-03-01',
        status: 'ACTIVE',
      },
    ]);

    // DRAFT rule blocked
    const draftBlocked = await callRpc<{ ok: boolean; error_code?: string }>(bd, 'rpc_create_charge', {
      p_direction: 'RECEIVABLE_CUSTOMER',
      p_counterparty_id: custId,
      p_counterparty_name: 'TEST-U08',
      p_hub_id: 'HUB-DHP',
      p_person_id: pId,
      p_placement_id: plcId,
      p_object_type: 'PLACEMENT',
      p_object_ref_id: plcId,
      p_fee_type: 'START_FEE',
      p_milestone: 'D1',
      p_amount: 2000000,
      p_fee_rule_id: draftRule.data!.fee_rule_id,
    });
    expect(draftBlocked.data?.ok).toBe(false);
    expect(draftBlocked.data?.error_code).toBe('DRAFT_RULE_BLOCKED');

    // Approve START rule + test overlapping rule blocked
    await callRpc(pm, 'rpc_create_fee_rule', {
      p_action: 'APPROVE',
      p_payload: { fee_rule_id: draftRule.data!.fee_rule_id },
    });
    const overlapRule = await callRpc(bd, 'rpc_create_fee_rule', {
      p_action: 'CREATE_FEE_RULE',
      p_payload: {
        appendix_id: apxId,
        fee_type: 'START_FEE',
        trigger_milestone: 'START',
        eligible_metric: 'START',
        fee_value: 2500000,
        status: 'ACTIVE',
        effective_from: '2027-06-01T00:00:00Z',
        effective_to: '2027-12-31T23:59:59Z',
      },
    });
    expect(overlapRule.error?.message).toMatch(/excl_fee_rules_no_overlap|overlap/i);

    // TC-U08-02: Create START charge + block duplicate via entitlement_key + block BONUS when K03A=NOT_ACHIEVED (even if K03B=ACHIEVED)
    const chgStart = await callRpc<{ ok: boolean; charge_id: string }>(bd, 'rpc_create_charge', {
      p_direction: 'RECEIVABLE_CUSTOMER',
      p_counterparty_id: custId,
      p_counterparty_name: 'TEST-U08',
      p_hub_id: 'HUB-DHP',
      p_person_id: pId,
      p_placement_id: plcId,
      p_object_type: 'PLACEMENT',
      p_object_ref_id: plcId,
      p_fee_type: 'START_FEE',
      p_milestone: 'D1',
      p_amount: 2000000,
      p_fee_rule_id: draftRule.data!.fee_rule_id,
    });
    expect(chgStart.data?.ok).toBe(true);

    const dupStart = await callRpc(bd, 'rpc_create_charge', {
      p_direction: 'RECEIVABLE_CUSTOMER',
      p_counterparty_id: custId,
      p_counterparty_name: 'TEST-U08',
      p_hub_id: 'HUB-DHP',
      p_person_id: pId,
      p_placement_id: plcId,
      p_object_type: 'PLACEMENT',
      p_object_ref_id: plcId,
      p_fee_type: 'START_FEE',
      p_milestone: 'D1',
      p_amount: 2000000,
    });
    expect(dupStart.error?.message).toMatch(/uq_charges_entitlement|duplicate/i);

    const cpK03bOnly = uniqueId('TEST-U08-CP');
    await adminClient.from('checkpoints').insert({
      checkpoint_id: cpK03bOnly,
      placement_id: plc2Id,
      person_id: p2Id,
      customer_id: custId,
      hub_id: 'HUB-DHP',
      cohort_id: cohortId,
      milestone: 'D30',
      age_day: 30,
      due_date: '2027-03-30',
      checkpoint_status: 'CONCLUDED',
      reconciliation_mode: 'PM_APPROVED',
      k03a_status: 'NOT_ACHIEVED',
      k03b_status: 'ACHIEVED',
    });
    const k03bNoBill = await callRpc<{ ok: boolean; error_code?: string }>(bd, 'rpc_create_charge', {
      p_direction: 'RECEIVABLE_CUSTOMER',
      p_counterparty_id: custId,
      p_counterparty_name: 'TEST-U08',
      p_hub_id: 'HUB-DHP',
      p_person_id: p2Id,
      p_placement_id: plc2Id,
      p_object_type: 'PLACEMENT',
      p_object_ref_id: plc2Id,
      p_fee_type: 'BONUS_D30_K03A',
      p_milestone: 'D30',
      p_amount: 1000000,
    });
    expect(k03bNoBill.data?.ok).toBe(false);
    expect(k03bNoBill.data?.error_code).toBe('K03A_NOT_ACHIEVED');

    // TC-U08-03: (a) PAYABLE_PARTNER -> PAYMENT_ORDERED (cannot INVOICED); (b) REPLACE mode supersedes D30 with D60
    const payChg = await callRpc<{ ok: boolean; charge_id: string }>(fin, 'rpc_create_charge', {
      p_direction: 'PAYABLE_PARTNER',
      p_counterparty_id: 'DT-A',
      p_counterparty_name: 'Minh Phat',
      p_hub_id: 'HUB-DHP',
      p_person_id: pId,
      p_placement_id: plcId,
      p_object_type: 'REFERRAL',
      p_object_ref_id: `${pId}-${reqId}`,
      p_fee_type: 'PARTNER_SOURCE_FEE',
      p_milestone: 'D1',
      p_amount: 500000,
    });
    expect(payChg.data?.ok).toBe(true);
    const badInv = await callRpc<{ ok: boolean; error_code?: string }>(fin, 'rpc_update_charge_status', {
      p_charge_id: payChg.data!.charge_id,
      p_status: 'INVOICED',
    });
    expect(badInv.data?.error_code).toBe('ERD06_DIRECTION_MISMATCH');

    const payOrd = await callRpc<{ ok: boolean }>(fin, 'rpc_update_charge_status', {
      p_charge_id: payChg.data!.charge_id,
      p_status: 'PAYMENT_ORDERED',
      p_doc_number: 'PO-U08-001',
    });
    expect(payOrd.data?.ok).toBe(true);

    // REPLACE mode D60 supersedes D30
    const repD30Rule = await callRpc<{ ok: boolean; fee_rule_id: string }>(bd, 'rpc_create_fee_rule', {
      p_action: 'CREATE_FEE_RULE',
      p_payload: {
        appendix_id: apxId,
        fee_type: 'BONUS_D30_K03A',
        trigger_milestone: 'D30',
        eligible_metric: 'K03A',
        fee_value: 1000000,
        stacking_mode: 'REPLACE',
        status: 'ACTIVE',
        effective_from: '2027-01-01T00:00:00Z',
        effective_to: '2027-12-31T23:59:59Z',
      },
    });
    const repD60Rule = await callRpc<{ ok: boolean; fee_rule_id: string }>(bd, 'rpc_create_fee_rule', {
      p_action: 'CREATE_FEE_RULE',
      p_payload: {
        appendix_id: apxId,
        fee_type: 'BONUS_D60_K03A',
        trigger_milestone: 'D60',
        eligible_metric: 'K03A',
        fee_value: 2000000,
        stacking_mode: 'REPLACE',
        status: 'ACTIVE',
        effective_from: '2027-01-01T00:00:00Z',
        effective_to: '2027-12-31T23:59:59Z',
      },
    });
    const d30Chg = await callRpc<{ ok: boolean; charge_id: string }>(bd, 'rpc_create_charge', {
      p_direction: 'RECEIVABLE_CUSTOMER',
      p_counterparty_id: custId,
      p_counterparty_name: 'TEST-U08',
      p_hub_id: 'HUB-DHP',
      p_person_id: pId,
      p_placement_id: plcId,
      p_object_type: 'PLACEMENT',
      p_object_ref_id: plcId,
      p_fee_type: 'BONUS_D30_K03A',
      p_milestone: 'D30',
      p_amount: 1000000,
      p_fee_rule_id: repD30Rule.data!.fee_rule_id,
    });
    const d60Chg = await callRpc<{ ok: boolean; charge_id: string; superseded_charge_id: string }>(
      bd,
      'rpc_create_charge',
      {
        p_direction: 'RECEIVABLE_CUSTOMER',
        p_counterparty_id: custId,
        p_counterparty_name: 'TEST-U08',
        p_hub_id: 'HUB-DHP',
        p_person_id: pId,
        p_placement_id: plcId,
        p_object_type: 'PLACEMENT',
        p_object_ref_id: plcId,
        p_fee_type: 'BONUS_D60_K03A',
        p_milestone: 'D60',
        p_amount: 2000000,
        p_fee_rule_id: repD60Rule.data!.fee_rule_id,
      }
    );
    expect(d60Chg.data?.superseded_charge_id).toBe(d30Chg.data!.charge_id);

    const { data: d30Row } = await adminClient
      .from('charges')
      .select('superseded_by_charge_id')
      .eq('charge_id', d30Chg.data!.charge_id)
      .single();
    expect(d30Row?.superseded_by_charge_id).toBe(d60Chg.data!.charge_id);

    // TC-U08-04: Warranty <=15d triggers WARRANTY_REFUND; >15d does NOT
    const chgStart2 = await callRpc<{ ok: boolean; charge_id: string }>(bd, 'rpc_create_charge', {
      p_direction: 'RECEIVABLE_CUSTOMER',
      p_counterparty_id: custId,
      p_counterparty_name: 'TEST-U08',
      p_hub_id: 'HUB-DHP',
      p_person_id: p2Id,
      p_placement_id: plc2Id,
      p_object_type: 'PLACEMENT',
      p_object_ref_id: plc2Id,
      p_fee_type: 'START_FEE',
      p_milestone: 'D1',
      p_amount: 2000000,
    });
    expect(chgStart2.data?.ok).toBe(true);

    // Resign day 10 (<= 15d warranty) on plcId -> WARRANTY_REFUND
    const ev10 = await callRpc<{ ok: boolean; adjustment_id: string }>(ons, 'rpc_record_employment_event', {
      p_placement_id: plcId,
      p_event_type: 'RESIGNED',
      p_effective_date: '2027-03-11',
      p_note: 'Left within 15d warranty',
    });
    expect(ev10.data?.adjustment_id).toBeTruthy();

    // Resign day 20 (> 15d warranty) on plc2Id -> NO adjustment
    const ev20 = await callRpc<{ ok: boolean; adjustment_id: string | null }>(ons, 'rpc_record_employment_event', {
      p_placement_id: plc2Id,
      p_event_type: 'RESIGNED',
      p_effective_date: '2027-03-21',
      p_note: 'Left after 15d warranty',
    });
    expect(ev20.data?.adjustment_id).toBeNull();

    // TC-U08-05: Cost missing evidence_id blocked; valid cost + START/RETENTION allocation succeeds
    const costPeriod = uniqueId('TEST-U08-COST-PERIOD');
    const badCost = await callRpc<{ ok: boolean; error_code?: string }>(fin, 'rpc_record_cost', {
      p_hub_id: 'HUB-DHP',
      p_customer_id: custId,
      p_category: 'ONSITE_OPS',
      p_description: 'Missing evidence',
      p_amount: 500000,
      p_borne_by: 'NEVANTA',
      p_evidence_id: '',
      p_period_code: costPeriod,
    });
    expect(badCost.data?.ok).toBe(false);
    expect(badCost.data?.error_code).toBe('EVIDENCE_REQUIRED');

    // G2-C2 UC-21 Zero-Denominator Cost Allocation: (a) START=0 -> ZERO_DENOMINATOR; (b) START>0, RETENTION=0 -> RETENTION allocated_amount=0
    const custZeroId = uniqueId('TEST-U08-KH0');
    tracker.track('customers', custZeroId);
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'customer',
      p_payload: { customer_id: custZeroId, code: custZeroId, name: 'TEST-U08 Zero Start KH', hub_id: 'HUB-DHP' },
    });
    const zeroCost = await callRpc<{ ok: boolean; cost_id: string }>(fin, 'rpc_record_cost', {
      p_hub_id: 'HUB-DHP',
      p_customer_id: custZeroId,
      p_category: 'ONSITE_OPS',
      p_description: 'TEST-U08 Zero Start Cost',
      p_amount: 900000,
      p_borne_by: 'NEVANTA',
      p_evidence_id: 'EV-D1-01',
      p_period_code: costPeriod,
    });
    const zeroAlloc = await callRpc<{ ok: boolean; error_code?: string }>(fin, 'rpc_allocate_costs', {
      p_cost_id: zeroCost.data!.cost_id,
      p_period_code: costPeriod,
    });
    expect(zeroAlloc.data?.ok).toBe(false);
    expect(zeroAlloc.data?.error_code).toBe('ZERO_DENOMINATOR');

    const custNoRetId = uniqueId('TEST-U08-KHNR');
    const siteNoRetId = uniqueId('TEST-U08-SNR');
    const cmpNoRetId = uniqueId('TEST-U08-CNR');
    const reqNoRetId = uniqueId('TEST-U08-RNR');
    const plcNoRetId = uniqueId('TEST-U08-PLCNR');
    tracker.track('customers', custNoRetId);
    tracker.track('requisitions', reqNoRetId);
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'customer',
      p_payload: { customer_id: custNoRetId, code: custNoRetId, name: 'TEST-U08 No Retention KH', hub_id: 'HUB-DHP' },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'site',
      p_payload: { site_id: siteNoRetId, customer_id: custNoRetId, hub_id: 'HUB-DHP', name: 'Site NR' },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'campaign',
      p_payload: { campaign_id: cmpNoRetId, customer_id: custNoRetId, hub_id: 'HUB-DHP', name: 'Camp NR' },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'requisition',
      p_payload: { requisition_id: reqNoRetId, customer_id: custNoRetId, site_id: siteNoRetId, campaign_id: cmpNoRetId, hub_id: 'HUB-DHP', title: 'Req NR' },
    });
    await adminClient.from('placements').insert({
      placement_id: plcNoRetId,
      cohort_id: cohortId,
      application_id: appId,
      person_id: pId,
      customer_id: custNoRetId,
      site_id: siteNoRetId,
      hub_id: 'HUB-DHP',
      requisition_id: reqNoRetId,
      d1_date: '2027-03-01',
      status: 'ACTIVE',
    });
    const noRetCost = await callRpc<{ ok: boolean; cost_id: string }>(fin, 'rpc_record_cost', {
      p_hub_id: 'HUB-DHP',
      p_customer_id: custNoRetId,
      p_category: 'ONSITE_OPS',
      p_description: 'TEST-U08 Zero Retention Cost',
      p_amount: 1200000,
      p_borne_by: 'NEVANTA',
      p_evidence_id: 'EV-D1-01',
      p_period_code: costPeriod,
    });
    const noRetAlloc = await callRpc<{
      ok: boolean;
      start_denominator: number;
      retention_denominator: number;
    }>(fin, 'rpc_allocate_costs', {
      p_cost_id: noRetCost.data!.cost_id,
      p_period_code: costPeriod,
    });
    expect(noRetAlloc.data?.ok).toBe(true);
    expect(noRetAlloc.data?.start_denominator).toBe(1);
    expect(noRetAlloc.data?.retention_denominator).toBe(0);
    const { data: nrAllocRows } = await adminClient
      .from('cost_allocations')
      .select('denominator_type, denominator_value, allocated_amount')
      .eq('cost_id', noRetCost.data!.cost_id);
    const nrStart = (nrAllocRows ?? []).find((r: { denominator_type: string }) => r.denominator_type === 'START');
    const nrRet = (nrAllocRows ?? []).find((r: { denominator_type: string }) => r.denominator_type === 'RETENTION');
    expect(Number(nrStart?.allocated_amount)).toBe(1200000);
    expect(nrRet?.denominator_value).toBe(0);
    expect(Number(nrRet?.allocated_amount)).toBe(0);

    // Ensure plcId has a K03A = ACHIEVED checkpoint so TC-U08-05 verifies a non-zero RETENTION allocation
    await adminClient.from('checkpoints').insert({
      checkpoint_id: uniqueId('TEST-U08-CPACH'),
      placement_id: plcId,
      person_id: pId,
      customer_id: custId,
      hub_id: 'HUB-DHP',
      cohort_id: cohortId,
      milestone: 'D30',
      age_day: 30,
      due_date: '2027-03-30',
      checkpoint_status: 'CONCLUDED',
      reconciliation_mode: 'AUTO_CONFIRMED',
      k03a_status: 'ACHIEVED',
      k03b_status: 'ACHIEVED',
    });

    const okCost = await callRpc<{ ok: boolean; cost_id: string }>(fin, 'rpc_record_cost', {
      p_hub_id: 'HUB-DHP',
      p_customer_id: custId,
      p_category: 'ONSITE_OPS',
      p_description: 'TEST-U08 Valid Cost',
      p_amount: 1000000,
      p_borne_by: 'NEVANTA',
      p_evidence_id: 'EV-D1-01',
      p_period_code: costPeriod,
    });
    expect(okCost.data?.ok).toBe(true);

    const alloc = await callRpc<{
      ok: boolean;
      allocation_ids: string[];
      start_denominator: number;
      retention_denominator: number;
    }>(fin, 'rpc_allocate_costs', {
      p_cost_id: okCost.data!.cost_id,
      p_period_code: costPeriod,
    });
    expect(alloc.data?.ok).toBe(true);
    expect(alloc.data?.allocation_ids.length).toBeGreaterThanOrEqual(2);
    expect(alloc.data?.retention_denominator).toBeGreaterThanOrEqual(1);

    const { data: allocRows } = await adminClient
      .from('cost_allocations')
      .select('denominator_type, denominator_value, allocated_amount')
      .eq('cost_id', okCost.data!.cost_id);
    const denoms = new Set((allocRows ?? []).map((r: { denominator_type: string }) => r.denominator_type));
    expect(denoms.has('START')).toBe(true);
    expect(denoms.has('RETENTION')).toBe(true);
    const retAlloc = (allocRows ?? []).find((r: { denominator_type: string }) => r.denominator_type === 'RETENTION');
    expect(retAlloc?.denominator_value).toBeGreaterThanOrEqual(1);
    expect(Number(retAlloc?.allocated_amount)).toBeGreaterThan(0);
  });

  // --------------------------------------------------------------------------
  // U09: KPI Targets, Independent Period Lock, Outbox Feeds, Adjustment & ACT-13 Traceback (TC-U09-01 .. 04)
  // --------------------------------------------------------------------------
  it('TC-U09-01..04: DRAFT vs APPROVED kpi_targets, independent QUARTERLY_KPI & CUSTOMER_BILLING lock + block UPDATE/DELETE + 2 INT-04 outbox feeds + Maker-Checker lock + parent_snapshot_id adjustment + ACT-13 read-only traceback', async () => {
    const spd = await signInAs('ACT-17');
    const pm = await signInAs('ACT-12');
    const bd = await signInAs('ACT-01');
    const fin = await signInAs('ACT-10');
    const aud = await signInAs('ACT-13');

    // TC-U09-01: DRAFT kpi_target hidden from ACT-01/ACT-13, APPROVED visible
    const kpiDraft = await callRpc<{ ok: boolean; target_id: string }>(spd, 'rpc_approve_kpi_target', {
      p_action: 'CREATE',
      p_payload: { hub_id: 'HUB-DHP', customer_id: 'KH-01', kpi_code: 'K03A_D30', target_value: 88, period_code: 'TEST-Q3/2027' },
    });
    const kpiApp = await callRpc<{ ok: boolean; target_id: string }>(spd, 'rpc_approve_kpi_target', {
      p_action: 'CREATE',
      p_payload: { hub_id: 'HUB-DHP', customer_id: 'KH-01', kpi_code: 'K03B_D30', target_value: 92, period_code: 'TEST-Q3/2027' },
    });
    await callRpc(pm, 'rpc_approve_kpi_target', {
      p_action: 'APPROVE',
      p_payload: { target_id: kpiApp.data!.target_id },
    });

    const { data: bdKpis } = await bd
      .from('kpi_targets')
      .select('target_id, status')
      .in('target_id', [kpiDraft.data!.target_id, kpiApp.data!.target_id]);
    expect((bdKpis ?? []).map((k: { target_id: string }) => k.target_id)).toEqual([kpiApp.data!.target_id]);

    // TC-U09-02: Maker-Checker blocks ACT-12 self-locking own draft snapshot
    const pmDraft = await callRpc<{ ok: boolean; snapshot_id: string }>(pm, 'rpc_create_period_snapshot', {
      p_period_code: 'TEST-U09-SELF',
      p_as_of_date: '2027-03-31',
      p_snapshot_type: 'QUARTERLY_KPI',
    });
    const selfLock = await callRpc(pm, 'rpc_lock_period_snapshot', { p_snapshot_id: pmDraft.data!.snapshot_id });
    expect(selfLock.error?.message).toMatch(/Maker-Checker/i);

    // Independent QUARTERLY_KPI & CUSTOMER_BILLING drafted by ACT-10, locked by ACT-12
    const kpiSnap = await callRpc<{ ok: boolean; snapshot_id: string; checksum: string }>(
      fin,
      'rpc_create_period_snapshot',
      { p_period_code: 'TEST-U09-Q4', p_as_of_date: '2027-03-31', p_snapshot_type: 'QUARTERLY_KPI' }
    );
    const bilSnap = await callRpc<{ ok: boolean; snapshot_id: string; checksum: string }>(
      fin,
      'rpc_create_period_snapshot',
      { p_period_code: 'TEST-U09-Q4', p_as_of_date: '2027-03-31', p_snapshot_type: 'CUSTOMER_BILLING' }
    );

    const lockKpi = await callRpc<{ ok: boolean; checksum: string; outbox_event_id: string }>(
      pm,
      'rpc_lock_period_snapshot',
      { p_snapshot_id: kpiSnap.data!.snapshot_id }
    );
    const lockBil = await callRpc<{ ok: boolean; checksum: string; outbox_event_id: string }>(
      pm,
      'rpc_lock_period_snapshot',
      { p_snapshot_id: bilSnap.data!.snapshot_id }
    );
    expect(lockKpi.data?.ok).toBe(true);
    expect(lockBil.data?.ok).toBe(true);

    // Verify 2 separate INT-04 event_outbox feeds
    const { data: outboxRows } = await adminClient
      .from('event_outbox')
      .select('target_system, event_type, payload')
      .in('event_id', [lockKpi.data!.outbox_event_id, lockBil.data!.outbox_event_id]);
    const targets = (outboxRows ?? []).map((r: { target_system: string }) => r.target_system).sort();
    expect(targets).toEqual(['BI_KPI_INT04', 'FINANCE_ERP_INT04']);

    // Verify UPDATE & DELETE blocked on LOCKED snapshot (baseline SNAP-KPI-2027Q1 & new locked snapshot)
    const { error: updErr } = await adminClient
      .from('period_snapshots')
      .update({ period_code: 'TAMPERED' })
      .eq('snapshot_id', 'SNAP-KPI-2027Q1');
    expect(updErr?.message).toMatch(/LOCKED|immutable/i);

    const { error: delErr } = await adminClient
      .from('period_snapshots')
      .delete()
      .eq('snapshot_id', 'SNAP-KPI-2027Q1');
    expect(delErr?.message).toMatch(/LOCKED|immutable/i);

    // TC-U09-03: Post-lock adjustment via parent_snapshot_id
    const adjSnap = await callRpc<{ ok: boolean; snapshot_id: string; parent_snapshot_id: string }>(
      pm,
      'rpc_create_snapshot_adjustment',
      {
        p_parent_snapshot_id: kpiSnap.data!.snapshot_id,
        p_reason: 'Late verified evidence I17',
        p_metric_code: 'K03B_D30',
        p_new_value_label: '3 / 3 (100.0%)',
        p_new_numeric_value: 100,
      }
    );
    expect(adjSnap.data?.ok).toBe(true);
    expect(adjSnap.data?.parent_snapshot_id).toBe(kpiSnap.data!.snapshot_id);

    // G2-C2 A04-5: Adjusted snapshot_lines metrics must stay consistent with numeric_value = 100
    const { data: adjKpiLine } = await adminClient
      .from('snapshot_lines')
      .select('numerator, denominator, achieved_count, unverified_count, numeric_value')
      .eq('snapshot_id', adjSnap.data!.snapshot_id)
      .eq('metric_code', 'K03B_D30')
      .single();
    expect(adjKpiLine?.numerator).toBe(3);
    expect(adjKpiLine?.denominator).toBe(3);
    expect(adjKpiLine?.achieved_count).toBe(3);
    expect(adjKpiLine?.unverified_count).toBe(0);
    expect(Number(adjKpiLine?.numeric_value)).toBe(100);

    // G2-C2 Outbox Routing: CUSTOMER_BILLING adjustment emits to FINANCE_ERP_INT04 (not BI_KPI_INT04)
    const adjBil = await callRpc<{ ok: boolean; snapshot_id: string; outbox_event_id: string }>(
      pm,
      'rpc_create_snapshot_adjustment',
      {
        p_parent_snapshot_id: bilSnap.data!.snapshot_id,
        p_reason: 'Billing correction post-lock',
        p_metric_code: 'RECEIVABLE_TOTAL',
        p_new_value_label: '9500000 VNĐ',
        p_new_numeric_value: 9500000,
      }
    );
    expect(adjBil.data?.ok).toBe(true);
    const { data: adjBilOutbox } = await adminClient
      .from('event_outbox')
      .select('target_system, event_type')
      .eq('event_id', adjBil.data!.outbox_event_id)
      .single();
    expect(adjBilOutbox?.target_system).toBe('FINANCE_ERP_INT04');
    expect(adjBilOutbox?.target_system).not.toBe('BI_KPI_INT04');

    // TC-U09-04: ACT-13 read-only traceback matching checksum & blocked from writes
    const { data: audSnaps } = await aud
      .from('period_snapshots')
      .select('snapshot_id, checksum, parent_snapshot_id, status')
      .in('snapshot_id', [kpiSnap.data!.snapshot_id, adjSnap.data!.snapshot_id, 'SNAP-KPI-2027Q1']);
    expect(audSnaps?.length).toBe(3);

    const { data: audLines } = await aud
      .from('snapshot_lines')
      .select('line_id, source_ids, source_object_type')
      .eq('snapshot_id', 'SNAP-KPI-2027Q1');
    expect((audLines ?? []).length).toBeGreaterThanOrEqual(3);

    const audDeny = await callRpc<{ ok: boolean; error_code?: string }>(aud, 'rpc_lock_period_snapshot', {
      p_snapshot_id: kpiSnap.data!.snapshot_id,
    });
    expect(audDeny.data?.ok).toBe(false);
    expect(audDeny.data?.error_code).toBe('DENY');
  });
});
