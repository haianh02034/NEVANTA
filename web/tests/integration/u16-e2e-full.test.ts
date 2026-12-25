import { describe, it, expect, afterAll } from 'vitest';
import {
  adminClient,
  callRpc,
  createAnonClient,
  FixtureTracker,
  signInAs,
  uniqueId,
} from './setup';

describe('U16: Full Isolated End-to-End Acceptance Scenario (U16a & U16b / TC-U16-01..06)', () => {
  const tracker = new FixtureTracker();

  afterAll(async () => {
    await tracker.cleanup();
  });

  it('TC-U16-01..06: Executes full U16a & U16b isolated flow -> K03A=1/3, K03B=2/3 + 1 pending, KH-01=7,000,000 đ, DT-A=500,000 đ, NOT_MATURE UV-03, post-lock adjustment 3/3, ACT-13 traceback & HUB-DHP vs HUB-QY isolation', async () => {
    const anon = createAnonClient();
    const bd = await signInAs('ACT-01');
    const hubDhp = await signInAs('ACT-02-DHP');
    const hubQy = await signInAs('ACT-02-QY');
    const ops = await signInAs('ACT-03');
    const rec = await signInAs('ACT-04');
    const ons = await signInAs('ACT-05');
    const vms = await signInAs('ACT-06');
    const gmd = await signInAs('ACT-09');
    const fin = await signInAs('ACT-10');
    const legal = await signInAs('ACT-11');
    const pm = await signInAs('ACT-12');
    const aud = await signInAs('ACT-13');

    // ------------------------------------------------------------------------
    // 1. Setup Isolated KH-01 (HUB-DHP), KH-02 (HUB-QY), DT-A & DT-B
    // ------------------------------------------------------------------------
    const kh1 = uniqueId('TEST-U16-KH01');
    const kh2 = uniqueId('TEST-U16-KH02');
    const site1 = uniqueId('TEST-U16-S1');
    const site2 = uniqueId('TEST-U16-S2');
    const cc1 = uniqueId('TEST-U16-CC1');
    const cc2 = uniqueId('TEST-U16-CC2');
    const cmp1 = uniqueId('TEST-U16-CMP1');
    const cmp2 = uniqueId('TEST-U16-CMP2');
    const req1 = uniqueId('TEST-U16-REQ1');
    const req2 = uniqueId('TEST-U16-REQ2');
    const dtA = uniqueId('TEST-U16-DTA');
    const dtB = uniqueId('TEST-U16-DTB');

    tracker.track('customers', kh1);
    tracker.track('customers', kh2);
    tracker.track('requisitions', req1);
    tracker.track('requisitions', req2);
    tracker.track('partners', dtA);
    tracker.track('partners', dtB);

    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'customer',
      p_payload: { customer_id: kh1, code: kh1, name: 'TEST-U16 KH-01 VinaTech', hub_id: 'HUB-DHP' },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'customer',
      p_payload: { customer_id: kh2, code: kh2, name: 'TEST-U16 KH-02 Amata', hub_id: 'HUB-QY' },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'site',
      p_payload: { site_id: site1, customer_id: kh1, hub_id: 'HUB-DHP', name: 'TEST-U16 Site 1' },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'site',
      p_payload: { site_id: site2, customer_id: kh2, hub_id: 'HUB-QY', name: 'TEST-U16 Site 2' },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'customer_contact',
      p_payload: { contact_id: cc1, customer_id: kh1, site_id: site1, full_name: 'KH01 HR Lead', can_confirm_d1: true, can_confirm_dx: true, active: true },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'customer_contact',
      p_payload: { contact_id: cc2, customer_id: kh2, site_id: site2, full_name: 'KH02 Ops Lead', can_confirm_d1: true, can_confirm_dx: true, active: true },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'campaign',
      p_payload: { campaign_id: cmp1, customer_id: kh1, hub_id: 'HUB-DHP', name: 'TEST-U16 Camp 1' },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'campaign',
      p_payload: { campaign_id: cmp2, customer_id: kh2, hub_id: 'HUB-QY', name: 'TEST-U16 Camp 2' },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'requisition',
      p_payload: { requisition_id: req1, customer_id: kh1, site_id: site1, campaign_id: cmp1, hub_id: 'HUB-DHP', title: 'TEST-U16 SMT Operator' },
    });
    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'requisition',
      p_payload: { requisition_id: req2, customer_id: kh2, site_id: site2, campaign_id: cmp2, hub_id: 'HUB-QY', title: 'TEST-U16 CNC Operator' },
    });

    // Contracts & Fee rules for KH-01 (Start 2M, Bonus D30 1M, warranty 15d) and KH-02 (Start 2M)
    const apx1 = await callRpc<{ appendix_id: string }>(bd, 'rpc_create_fee_rule', {
      p_action: 'CREATE_APPENDIX',
      p_payload: {
        customer_id: kh1, code: uniqueId('APX1'), service_line: 'RPO_SMT', fee_model: 'ADDITIVE',
        start_fee: 2000000, bonus_d30_fee: 1000000, warranty_days: 15,
        effective_from: '2027-01-01', effective_to: '2027-12-31', status: 'ACTIVE',
      },
    });
    const fr1Start = await callRpc<{ fee_rule_id: string }>(bd, 'rpc_create_fee_rule', {
      p_action: 'CREATE_FEE_RULE',
      p_payload: {
        appendix_id: apx1.data!.appendix_id, fee_type: 'START_FEE', trigger_milestone: 'START',
        eligible_metric: 'START', fee_value: 2000000, stacking_mode: 'ADDITIVE', warranty_days: 15,
        status: 'ACTIVE', effective_from: '2027-01-01T00:00:00Z', effective_to: '2027-12-31T23:59:59Z',
      },
    });
    const fr1D30 = await callRpc<{ fee_rule_id: string }>(bd, 'rpc_create_fee_rule', {
      p_action: 'CREATE_FEE_RULE',
      p_payload: {
        appendix_id: apx1.data!.appendix_id, fee_type: 'BONUS_D30_K03A', trigger_milestone: 'D30',
        eligible_metric: 'K03A', fee_value: 1000000, stacking_mode: 'ADDITIVE', warranty_days: 15,
        status: 'ACTIVE', effective_from: '2027-01-01T00:00:00Z', effective_to: '2027-12-31T23:59:59Z',
      },
    });

    // VMS Partner terms (500K D1 fee) + allocations on REQ-02
    const ptARes = await callRpc<{ ok: boolean }>(vms, 'rpc_create_partner_term', {
      p_partner_id: dtA, p_fee_rate: 500000,
      p_effective_from: '2027-01-01T00:00:00Z', p_effective_to: '2027-12-31T23:59:59Z',
      p_partner_payload: { partner_id: dtA, code: dtA, name: 'TEST-U16 DT-A Minh Phat', hub_ids: ['HUB-QY'] },
    });
    expect(ptARes.error).toBeNull();
    const ptBRes = await callRpc<{ ok: boolean }>(vms, 'rpc_create_partner_term', {
      p_partner_id: dtB, p_fee_rate: 500000,
      p_effective_from: '2027-01-01T00:00:00Z', p_effective_to: '2027-12-31T23:59:59Z',
      p_partner_payload: { partner_id: dtB, code: dtB, name: 'TEST-U16 DT-B Bac Bo', hub_ids: ['HUB-QY'] },
    });
    expect(ptBRes.error).toBeNull();
    const alcA = await callRpc<{ ok: boolean; allocation_id: string }>(vms, 'rpc_create_allocation', {
      p_requisition_id: req2, p_partner_id: dtA, p_target_quota: 10,
    });
    expect(alcA.error).toBeNull();
    const alcB = await callRpc<{ ok: boolean; allocation_id: string }>(vms, 'rpc_create_allocation', {
      p_requisition_id: req2, p_partner_id: dtB, p_target_quota: 10,
    });
    expect(alcB.error).toBeNull();

    // ------------------------------------------------------------------------
    // 2. TC-U16-01 (U16a): UV-01 @ KH-01 via Web -> D1=2027-03-01 -> D30 K03A=ACHIEVED -> 3,000,000 đ
    // ------------------------------------------------------------------------
    const jd1 = await callRpc<{ jd_version_id: string }>(bd, 'rpc_create_jd_version', {
      p_requisition_id: req1, p_title_vi: 'TEST-U16 SMT v1', p_title_en: 'TEST-U16 SMT v1 EN',
      p_salary_range: '10-12M', p_shift_pattern: '2 shifts', p_requirements: ['18+'], p_benefits: ['BHXH'],
      p_internal_notes: 'Start 2M + D30 1M',
    });
    await callRpc(ops, 'rpc_confirm_jd_version', { p_jd_version_id: jd1.data!.jd_version_id });
    await callRpc(bd, 'rpc_create_publication_draft', {
      p_jd_version_id: jd1.data!.jd_version_id,
      p_allowed_fields: ['title', 'salaryRange', 'shiftPattern'],
      p_payload: {},
    });

    const pub1Id = uniqueId('TEST-U16-PUB1');
    tracker.track('web_publications', pub1Id);
    await callRpc(gmd, 'rpc_publish_web_listing', {
      p_publication_id: pub1Id, p_action: 'CREATE_DRAFT',
      p_payload: { jd_version_id: jd1.data!.jd_version_id, requisition_id: req1, hub_id: 'HUB-DHP', title_vi: 'TEST-U16 SMT Public', title_en: 'TEST-U16 SMT Public EN' },
    });
    await callRpc(gmd, 'rpc_publish_web_listing', { p_publication_id: pub1Id, p_action: 'SUBMIT_REVIEW' });
    await callRpc(legal, 'rpc_publish_web_listing', { p_publication_id: pub1Id, p_action: 'LEGAL_APPROVE' });
    await callRpc(pm, 'rpc_publish_web_listing', { p_publication_id: pub1Id, p_action: 'PUBLISH' });

    // Migration 0017: direct anon EXECUTE on rpc_submit_public_application is revoked;
    // simulate the Turnstile-verified Edge Function via adminClient (service_role).
    const uv1Sub = await callRpc<{ submission_id: string; receipt_id: string }>(adminClient, 'rpc_submit_public_application', {
      p_publication_id: pub1Id, p_full_name: 'TEST-U16 UV-01 An', p_phone: '0904000001',
      p_consent_accepted: true, p_idempotency_key: uniqueId('U16-UV1'),
    });
    expect(uv1Sub.data?.receipt_id).toMatch(/^NVT-/);

    const uv1Ver = await callRpc<{ person_id: string; application_id: string }>(rec, 'rpc_verify_person_and_application', {
      p_submission_id: uv1Sub.data!.submission_id,
      p_full_name: 'TEST-U16 UV-01 An', p_phone: '0904000001', p_national_id: '031098000901', p_date_of_birth: '1998-04-12',
    });
    const uv1Pid = uv1Ver.data!.person_id;
    const uv1AppId = uv1Ver.data!.application_id;
    tracker.track('persons', uv1Pid);

    await callRpc(rec, 'rpc_upsert_passport_skill', {
      p_person_id: uv1Pid, p_skill_code: 'ESD-SAFE', p_skill_name: 'ESD', p_level: 'ADVANCED', p_verify: true,
      p_evidence_payload: { title: 'ESD Cert', allowed_use: 'JOB_FIT_ELIGIBLE', valid_to: '2028-12-31' },
    });
    await callRpc(rec, 'rpc_run_job_fit', { p_application_id: uv1AppId });
    await callRpc(rec, 'rpc_advance_application', { p_application_id: uv1AppId, p_to_status: 'SCREENING' });
    await callRpc(rec, 'rpc_advance_application', { p_application_id: uv1AppId, p_to_status: 'INTERVIEWING' });
    await callRpc(rec, 'rpc_advance_application', { p_application_id: uv1AppId, p_to_status: 'OFFERED' });
    await callRpc(rec, 'rpc_advance_application', { p_application_id: uv1AppId, p_to_status: 'OFFER_ACCEPTED' });

    const uv1D1p = await callRpc<{ proposal_id: string }>(ons, 'rpc_create_d1_proposal', {
      p_application_id: uv1AppId, p_proposed_d1_date: '2027-03-01', p_on_behalf_of: cc1,
      p_intake_channel: 'paper_timesheet', p_evidence_id: 'EV-D1-01',
    });
    const uv1D1Dec = await callRpc<{ placement_id: string; cohort_id: string }>(hubDhp, 'rpc_decide_d1_proposal', {
      p_proposal_id: uv1D1p.data!.proposal_id, p_decision: 'APPROVED',
    });
    const uv1PlcId = uv1D1Dec.data!.placement_id;
    tracker.track('cohorts', uv1D1Dec.data!.cohort_id);

    const { data: uv1D30Cp } = await adminClient
      .from('checkpoints').select('checkpoint_id, due_date')
      .eq('placement_id', uv1PlcId).eq('milestone', 'D30').single();
    expect(uv1D30Cp?.due_date).toBe('2027-03-30');

    await callRpc(hubDhp, 'rpc_record_checkpoint_observation', {
      p_checkpoint_id: uv1D30Cp!.checkpoint_id, p_observer_type: 'CUSTOMER',
      p_working_at_original_customer: true, p_working_anywhere: true, p_has_verified_evidence: true,
      p_on_behalf_of: 'KH01 HR Lead', p_intake_channel: 'email', p_evidence_id: 'EV-DX-01',
    });
    const uv1Obs2 = await callRpc<{ reconciliation_mode: string; k03a_status: string; k03b_status: string }>(
      hubDhp, 'rpc_record_checkpoint_observation',
      {
        p_checkpoint_id: uv1D30Cp!.checkpoint_id, p_observer_type: 'WORKER',
        p_working_at_original_customer: true, p_working_anywhere: true, p_has_verified_evidence: true,
        p_on_behalf_of: 'UV-01', p_intake_channel: 'zalo', p_evidence_id: 'EV-DX-01',
      }
    );
    expect(uv1Obs2.data?.reconciliation_mode).toBe('AUTO_CONFIRMED');
    expect(uv1Obs2.data?.k03a_status).toBe('ACHIEVED');
    expect(uv1Obs2.data?.k03b_status).toBe('ACHIEVED');

    await callRpc(bd, 'rpc_create_charge', {
      p_direction: 'RECEIVABLE_CUSTOMER', p_counterparty_id: kh1, p_counterparty_name: 'TEST-U16 KH-01',
      p_hub_id: 'HUB-DHP', p_person_id: uv1Pid, p_placement_id: uv1PlcId,
      p_object_type: 'PLACEMENT', p_object_ref_id: uv1PlcId, p_fee_type: 'START_FEE',
      p_milestone: 'D1', p_amount: 2000000, p_fee_rule_id: fr1Start.data!.fee_rule_id,
    });
    await callRpc(bd, 'rpc_create_charge', {
      p_direction: 'RECEIVABLE_CUSTOMER', p_counterparty_id: kh1, p_counterparty_name: 'TEST-U16 KH-01',
      p_hub_id: 'HUB-DHP', p_person_id: uv1Pid, p_placement_id: uv1PlcId,
      p_object_type: 'PLACEMENT', p_object_ref_id: uv1PlcId, p_fee_type: 'BONUS_D30_K03A',
      p_milestone: 'D30', p_amount: 1000000, p_fee_rule_id: fr1D30.data!.fee_rule_id,
    });

    // ------------------------------------------------------------------------
    // 3. TC-U16-02 (U16b-1): UV-02 @ KH-02 — JD v1 -> v2 migration while interviewing
    // ------------------------------------------------------------------------
    const jd2v1 = await callRpc<{ jd_version_id: string }>(bd, 'rpc_create_jd_version', {
      p_requisition_id: req2, p_title_vi: 'TEST-U16 CNC v1', p_title_en: 'TEST-U16 CNC v1 EN',
      p_salary_range: '11-14M', p_shift_pattern: 'Day', p_requirements: ['CNC'], p_benefits: ['Dorm'],
    });
    await callRpc(ops, 'rpc_confirm_jd_version', { p_jd_version_id: jd2v1.data!.jd_version_id });

    const uv2Pid = uniqueId('TEST-U16-UV2');
    const uv2AppId = uniqueId('TEST-U16-APP2');
    tracker.track('persons', uv2Pid);
    await adminClient.from('persons').insert({
      person_id: uv2Pid, code: uv2Pid, full_name: 'TEST-U16 UV-02 Binh',
      phone_masked: '0915***002', phone_hash: `hash-${uv2Pid}`, national_id_masked: '0220***002', national_id_hash: `nid-${uv2Pid}`,
      date_of_birth: '1996-08-22', gender: 'Nữ', hub_id: 'HUB-QY', verification_status: 'VERIFIED',
    });
    await adminClient.from('applications').insert({
      application_id: uv2AppId, person_id: uv2Pid, requisition_id: req2, jd_version_id: jd2v1.data!.jd_version_id,
      customer_id: kh2, hub_id: 'HUB-QY', site_id: site2, source_channel: 'INTERNAL_RECRUITER',
      status: 'INTERVIEWING', application_status: 'INTERVIEWING',
      history: [{ historyId: 'H-UV2-1', toStatus: 'INTERVIEWING', jdVersionId: jd2v1.data!.jd_version_id }],
    });

    const jd2v2 = await callRpc<{ jd_version_id: string }>(bd, 'rpc_create_jd_version', {
      p_requisition_id: req2, p_title_vi: 'TEST-U16 CNC v2', p_title_en: 'TEST-U16 CNC v2 EN',
      p_salary_range: '12.5-16M', p_shift_pattern: '2 shifts', p_requirements: ['CNC', 'QC'], p_benefits: ['Dorm'],
    });
    await callRpc(ops, 'rpc_confirm_jd_version', { p_jd_version_id: jd2v2.data!.jd_version_id });
    await callRpc(pm, 'rpc_migrate_application_jd', {
      p_application_id: uv2AppId, p_to_jd_version_id: jd2v2.data!.jd_version_id, p_reason: 'Upgrade to QC JD v2',
    });
    const { data: jd2v1After } = await adminClient
      .from('jd_versions').select('lifecycle_status').eq('jd_version_id', jd2v1.data!.jd_version_id).single();
    expect(jd2v1After?.lifecycle_status).toBe('SUPERSEDED');

    // ------------------------------------------------------------------------
    // 4. TC-U16-03 (U16b-2): UV-03 @ KH-02 — DT-A vs DT-B -> DT-A wins 500K, D1=2027-03-20 (NOT_MATURE)
    // ------------------------------------------------------------------------
    const uv3Pid = uniqueId('TEST-U16-UV3');
    const uv3AppId = uniqueId('TEST-U16-APP3');
    tracker.track('persons', uv3Pid);
    await adminClient.from('persons').insert({
      person_id: uv3Pid, code: uv3Pid, full_name: 'TEST-U16 UV-03 Cuong',
      phone_masked: '0987***003', phone_hash: `hash-${uv3Pid}`, national_id_masked: '0220***003', national_id_hash: `nid-${uv3Pid}`,
      date_of_birth: '1995-11-05', gender: 'Nam', hub_id: 'HUB-QY', verification_status: 'VERIFIED',
    });
    await adminClient.from('applications').insert({
      application_id: uv3AppId, person_id: uv3Pid, requisition_id: req2, jd_version_id: jd2v2.data!.jd_version_id,
      customer_id: kh2, hub_id: 'HUB-QY', site_id: site2, source_channel: 'PARTNER_VMS',
      status: 'OFFER_ACCEPTED', application_status: 'OFFER_ACCEPTED',
    });

    await callRpc(vms, 'rpc_record_referral', { p_allocation_id: alcA.data!.allocation_id, p_person_id: uv3Pid, p_evidence_id: 'EV-DISP-A' });
    const uv3Ref2 = await callRpc<{ dispute_id: string }>(vms, 'rpc_record_referral', {
      p_allocation_id: alcB.data!.allocation_id, p_person_id: uv3Pid, p_evidence_id: 'EV-DISP-B',
    });
    await callRpc(ops, 'rpc_decide_source_dispute', {
      p_dispute_id: uv3Ref2.data!.dispute_id, p_action: 'ASSESS', p_winner_partner_id: dtA, p_reason: 'DT-A first',
    });
    await callRpc(pm, 'rpc_decide_source_dispute', {
      p_dispute_id: uv3Ref2.data!.dispute_id, p_action: 'APPROVE', p_winner_partner_id: dtA, p_reason: 'DT-A approved',
    });

    const uv3D1p = await callRpc<{ proposal_id: string }>(ons, 'rpc_create_d1_proposal', {
      p_application_id: uv3AppId, p_proposed_d1_date: '2027-03-20', p_on_behalf_of: cc2,
      p_intake_channel: 'email', p_evidence_id: 'EV-D1-01',
    });
    const uv3D1Dec = await callRpc<{ cohort_id: string }>(hubQy, 'rpc_decide_d1_proposal', {
      p_proposal_id: uv3D1p.data!.proposal_id, p_decision: 'APPROVED',
    });
    tracker.track('cohorts', uv3D1Dec.data!.cohort_id);

    const uv3Fee = await callRpc<{ ok: boolean; charge_id: string }>(vms, 'rpc_transfer_attribution_to_commercial', {
      p_dispute_id: uv3Ref2.data!.dispute_id,
    });
    expect(uv3Fee.data?.ok).toBe(true);

    // G2-R3: DT-B duplicate entitlement_key rejection inside U16
    const uv3DupB = await callRpc(vms, 'rpc_create_charge', {
      p_direction: 'PAYABLE_PARTNER',
      p_counterparty_id: dtB,
      p_counterparty_name: 'TEST-U16 DT-B Bac Bo',
      p_hub_id: 'HUB-QY',
      p_person_id: uv3Pid,
      p_placement_id: null,
      p_object_type: 'REFERRAL',
      p_object_ref_id: `${uv3Pid}-${req2}`,
      p_fee_type: 'PARTNER_SOURCE_FEE',
      p_milestone: 'D1',
      p_amount: 500000,
    });
    expect(uv3DupB.error?.message).toMatch(/uq_charges_entitlement|duplicate/i);

    // ------------------------------------------------------------------------
    // 5. TC-U16-04 (U16b-3): UV-04 @ KH-01 — D1=2027-03-01, resign 20/03 (>15d), external job 25/03 -> K03A=NOT_ACHIEVED, K03B=ACHIEVED, 2M Start only
    // ------------------------------------------------------------------------
    const uv4Pid = uniqueId('TEST-U16-UV4');
    const uv4AppId = uniqueId('TEST-U16-APP4');
    tracker.track('persons', uv4Pid);
    await adminClient.from('persons').insert({
      person_id: uv4Pid, code: uv4Pid, full_name: 'TEST-U16 UV-04 Dung',
      phone_masked: '0936***004', phone_hash: `hash-${uv4Pid}`, national_id_masked: '0310***004', national_id_hash: `nid-${uv4Pid}`,
      date_of_birth: '1997-02-18', gender: 'Nam', hub_id: 'HUB-DHP', verification_status: 'VERIFIED',
    });
    await adminClient.from('applications').insert({
      application_id: uv4AppId, person_id: uv4Pid, requisition_id: req1, jd_version_id: jd1.data!.jd_version_id,
      customer_id: kh1, hub_id: 'HUB-DHP', site_id: site1, source_channel: 'INTERNAL_RECRUITER',
      status: 'OFFER_ACCEPTED', application_status: 'OFFER_ACCEPTED',
    });
    const uv4D1p = await callRpc<{ proposal_id: string }>(ons, 'rpc_create_d1_proposal', {
      p_application_id: uv4AppId, p_proposed_d1_date: '2027-03-01', p_on_behalf_of: cc1,
      p_intake_channel: 'paper_timesheet', p_evidence_id: 'EV-D1-01',
    });
    const uv4D1Dec = await callRpc<{ placement_id: string; cohort_id: string }>(hubDhp, 'rpc_decide_d1_proposal', {
      p_proposal_id: uv4D1p.data!.proposal_id, p_decision: 'APPROVED',
    });
    const uv4PlcId = uv4D1Dec.data!.placement_id;
    tracker.track('cohorts', uv4D1Dec.data!.cohort_id);

    await callRpc(bd, 'rpc_create_charge', {
      p_direction: 'RECEIVABLE_CUSTOMER', p_counterparty_id: kh1, p_counterparty_name: 'TEST-U16 KH-01',
      p_hub_id: 'HUB-DHP', p_person_id: uv4Pid, p_placement_id: uv4PlcId,
      p_object_type: 'PLACEMENT', p_object_ref_id: uv4PlcId, p_fee_type: 'START_FEE',
      p_milestone: 'D1', p_amount: 2000000, p_fee_rule_id: fr1Start.data!.fee_rule_id,
    });

    // Resign on 2027-03-20 (day 19 > 15d warranty -> no refund)
    const uv4Resign = await callRpc<{ ok: boolean; adjustment_id: string | null }>(ons, 'rpc_record_employment_event', {
      p_placement_id: uv4PlcId, p_event_type: 'RESIGNED', p_effective_date: '2027-03-20', p_note: 'After 15d warranty',
    });
    expect(uv4Resign.data?.adjustment_id).toBeNull();

    const { data: uv4D30Cp } = await adminClient
      .from('checkpoints').select('checkpoint_id')
      .eq('placement_id', uv4PlcId).eq('milestone', 'D30').single();
    await callRpc(hubDhp, 'rpc_record_checkpoint_observation', {
      p_checkpoint_id: uv4D30Cp!.checkpoint_id, p_observer_type: 'CUSTOMER',
      p_working_at_original_customer: false, p_working_anywhere: false, p_has_verified_evidence: true,
      p_on_behalf_of: 'KH01 HR Lead', p_intake_channel: 'email',
    });
    await callRpc(hubDhp, 'rpc_record_checkpoint_observation', {
      p_checkpoint_id: uv4D30Cp!.checkpoint_id, p_observer_type: 'WORKER',
      p_working_at_original_customer: false, p_working_anywhere: true, p_has_verified_evidence: true,
      p_on_behalf_of: 'UV-04', p_intake_channel: 'zalo', p_evidence_id: 'EV-DX-04', p_effective_date: '2027-03-25',
    });

    // Bonus D30 blocked for UV-04 because K03A = NOT_ACHIEVED
    const uv4NoBonus = await callRpc<{ ok: boolean; error_code?: string }>(bd, 'rpc_create_charge', {
      p_direction: 'RECEIVABLE_CUSTOMER', p_counterparty_id: kh1, p_counterparty_name: 'TEST-U16 KH-01',
      p_hub_id: 'HUB-DHP', p_person_id: uv4Pid, p_placement_id: uv4PlcId,
      p_object_type: 'PLACEMENT', p_object_ref_id: uv4PlcId, p_fee_type: 'BONUS_D30_K03A',
      p_milestone: 'D30', p_amount: 1000000,
    });
    expect(uv4NoBonus.data?.error_code).toBe('K03A_NOT_ACHIEVED');

    // ------------------------------------------------------------------------
    // 6. TC-U16-05 (U16b-4): UV-05 @ KH-01 — D1=2027-03-01, self-declared unverified I17 -> K03B=PENDING_VERIFICATION, 2M Start only
    // ------------------------------------------------------------------------
    const uv5Pid = uniqueId('TEST-U16-UV5');
    const uv5AppId = uniqueId('TEST-U16-APP5');
    tracker.track('persons', uv5Pid);
    await adminClient.from('persons').insert({
      person_id: uv5Pid, code: uv5Pid, full_name: 'TEST-U16 UV-05 Hoa',
      phone_masked: '0978***005', phone_hash: `hash-${uv5Pid}`, national_id_masked: '0310***005', national_id_hash: `nid-${uv5Pid}`,
      date_of_birth: '1999-07-30', gender: 'Nữ', hub_id: 'HUB-DHP', verification_status: 'VERIFIED',
    });
    await adminClient.from('applications').insert({
      application_id: uv5AppId, person_id: uv5Pid, requisition_id: req1, jd_version_id: jd1.data!.jd_version_id,
      customer_id: kh1, hub_id: 'HUB-DHP', site_id: site1, source_channel: 'INTERNAL_RECRUITER',
      status: 'OFFER_ACCEPTED', application_status: 'OFFER_ACCEPTED',
    });
    const uv5D1p = await callRpc<{ proposal_id: string }>(ons, 'rpc_create_d1_proposal', {
      p_application_id: uv5AppId, p_proposed_d1_date: '2027-03-01', p_on_behalf_of: cc1,
      p_intake_channel: 'email', p_evidence_id: 'EV-D1-01',
    });
    const uv5D1Dec = await callRpc<{ placement_id: string; cohort_id: string }>(hubDhp, 'rpc_decide_d1_proposal', {
      p_proposal_id: uv5D1p.data!.proposal_id, p_decision: 'APPROVED',
    });
    const uv5PlcId = uv5D1Dec.data!.placement_id;
    tracker.track('cohorts', uv5D1Dec.data!.cohort_id);

    await callRpc(bd, 'rpc_create_charge', {
      p_direction: 'RECEIVABLE_CUSTOMER', p_counterparty_id: kh1, p_counterparty_name: 'TEST-U16 KH-01',
      p_hub_id: 'HUB-DHP', p_person_id: uv5Pid, p_placement_id: uv5PlcId,
      p_object_type: 'PLACEMENT', p_object_ref_id: uv5PlcId, p_fee_type: 'START_FEE',
      p_milestone: 'D1', p_amount: 2000000, p_fee_rule_id: fr1Start.data!.fee_rule_id,
    });

    const { data: uv5D30Cp } = await adminClient
      .from('checkpoints').select('checkpoint_id')
      .eq('placement_id', uv5PlcId).eq('milestone', 'D30').single();
    await callRpc(hubDhp, 'rpc_record_checkpoint_observation', {
      p_checkpoint_id: uv5D30Cp!.checkpoint_id, p_observer_type: 'CUSTOMER',
      p_working_at_original_customer: false, p_working_anywhere: false, p_has_verified_evidence: true,
      p_on_behalf_of: 'KH01 HR Lead', p_intake_channel: 'email',
    });
    await callRpc(hubDhp, 'rpc_record_checkpoint_observation', {
      p_checkpoint_id: uv5D30Cp!.checkpoint_id, p_observer_type: 'WORKER',
      p_working_at_original_customer: false, p_working_anywhere: true, p_has_verified_evidence: false,
      p_on_behalf_of: 'UV-05', p_intake_channel: 'phone',
    });

    // ------------------------------------------------------------------------
    // 7. Verify Target Aggregations, Snapshots, Post-Lock Adjustment & Isolation
    // ------------------------------------------------------------------------
    const kpiDraft = await callRpc<{ ok: boolean; snapshot_id: string }>(fin, 'rpc_create_period_snapshot', {
      p_period_code: 'TEST-U16-Q1/2027',
      p_as_of_date: '2027-03-31',
      p_snapshot_type: 'QUARTERLY_KPI',
      p_customer_id: kh1,
    });
    expect(kpiDraft.data?.ok).toBe(true);
    const { data: kpiLines } = await adminClient
      .from('snapshot_lines')
      .select('metric_code, numerator, denominator, unverified_count')
      .eq('snapshot_id', kpiDraft.data!.snapshot_id);
    const lm = Object.fromEntries((kpiLines ?? []).map((l: { metric_code: string }) => [l.metric_code, l]));
    expect(lm.K03A_D30.numerator).toBe(1);
    expect(lm.K03A_D30.denominator).toBe(3);
    expect(lm.K03B_D30.numerator).toBe(2);
    expect(lm.K03B_D30.denominator).toBe(3);
    expect(lm.K03B_D30.unverified_count).toBe(1);

    // G2-R3: NOT_MATURE_D30 for UV-03 at kh2 (D1=2027-03-20 -> D30=2027-04-18 > as_of_date 2027-03-31)
    const kpiDraftKh2 = await callRpc<{ ok: boolean; snapshot_id: string }>(fin, 'rpc_create_period_snapshot', {
      p_period_code: 'TEST-U16-Q1-KH2',
      p_as_of_date: '2027-03-31',
      p_snapshot_type: 'QUARTERLY_KPI',
      p_customer_id: kh2,
    });
    expect(kpiDraftKh2.data?.ok).toBe(true);
    const { data: kh2Lines } = await adminClient
      .from('snapshot_lines')
      .select('metric_code, denominator, not_mature_count')
      .eq('snapshot_id', kpiDraftKh2.data!.snapshot_id);
    const kh2Map = Object.fromEntries((kh2Lines ?? []).map((l: { metric_code: string }) => [l.metric_code, l]));
    expect(kh2Map.K03A_D30.denominator).toBe(0);
    expect(kh2Map.NOT_MATURE_D30.not_mature_count).toBe(1);

    // Commercial totals for TEST-U16-KH01 = 7,000,000 đ, TEST-U16-DTA = 500,000 đ
    const bilDraft = await callRpc<{ ok: boolean; snapshot_id: string }>(fin, 'rpc_create_period_snapshot', {
      p_period_code: 'TEST-U16-Q1/2027',
      p_as_of_date: '2027-03-31',
      p_snapshot_type: 'CUSTOMER_BILLING',
      p_customer_id: kh1,
    });
    const { data: bilLines } = await adminClient
      .from('snapshot_lines')
      .select('metric_code, numeric_value')
      .eq('snapshot_id', bilDraft.data!.snapshot_id);
    const bm = Object.fromEntries((bilLines ?? []).map((l: { metric_code: string }) => [l.metric_code, l]));
    expect(Number(bm.RECEIVABLE_TOTAL.numeric_value)).toBe(7000000);

    const { data: dtACharges } = await adminClient
      .from('charges')
      .select('amount, direction, charge_status')
      .eq('counterparty_id', dtA)
      .eq('direction', 'PAYABLE_PARTNER');
    expect(dtACharges?.length).toBe(1);
    expect(dtACharges?.[0].amount).toBe(500000);

    // Lock global U16 QUARTERLY_KPI & CUSTOMER_BILLING snapshots (customer_id = NULL so test customers stay deletable)
    const globalKpi = await callRpc<{ ok: boolean; snapshot_id: string }>(fin, 'rpc_create_period_snapshot', {
      p_period_code: 'TEST-U16-LOCK',
      p_as_of_date: '2027-03-31',
      p_snapshot_type: 'QUARTERLY_KPI',
    });
    const lockGlobal = await callRpc<{ ok: boolean }>(pm, 'rpc_lock_period_snapshot', {
      p_snapshot_id: globalKpi.data!.snapshot_id,
    });
    expect(lockGlobal.data?.ok).toBe(true);

    const globalBil = await callRpc<{ ok: boolean; snapshot_id: string }>(fin, 'rpc_create_period_snapshot', {
      p_period_code: 'TEST-U16-LOCK-BIL',
      p_as_of_date: '2027-03-31',
      p_snapshot_type: 'CUSTOMER_BILLING',
    });
    const lockGlobalBil = await callRpc<{ ok: boolean; outbox_event_id: string }>(pm, 'rpc_lock_period_snapshot', {
      p_snapshot_id: globalBil.data!.snapshot_id,
    });
    expect(lockGlobalBil.data?.ok).toBe(true);
    const { data: bilOutbox } = await adminClient
      .from('event_outbox')
      .select('target_system')
      .eq('event_id', lockGlobalBil.data!.outbox_event_id)
      .single();
    expect(bilOutbox?.target_system).toBe('FINANCE_ERP_INT04');

    // UV-05 submits verified external evidence after period lock -> adjustment snapshot 3/3
    await callRpc(pm, 'rpc_conclude_checkpoint_manual', {
      p_checkpoint_id: uv5D30Cp!.checkpoint_id,
      p_k03a_status: 'NOT_ACHIEVED',
      p_k03b_status: 'ACHIEVED',
      p_note: 'Post-lock verified external employment for UV-05',
    });
    const adjRes = await callRpc<{ ok: boolean; snapshot_id: string; parent_snapshot_id: string }>(
      pm,
      'rpc_create_snapshot_adjustment',
      {
        p_parent_snapshot_id: globalKpi.data!.snapshot_id,
        p_reason: 'UV-05 verified post-lock evidence I17',
        p_metric_code: 'K03B_D30',
        p_new_value_label: '3 / 3 (100.0%)',
        p_new_numeric_value: 100,
      }
    );
    expect(adjRes.data?.ok).toBe(true);
    expect(adjRes.data?.parent_snapshot_id).toBe(globalKpi.data!.snapshot_id);

    // TC-U16-06: (a) ACT-13 read-only traceback; (b) HUB-DHP cannot see HUB-QY UV-02/UV-03
    const { data: audTrace } = await aud
      .from('period_snapshots')
      .select('snapshot_id, checksum, parent_snapshot_id, status')
      .in('snapshot_id', [
        'SNAP-KPI-2027Q1',
        'SNAP-BIL-2027Q1',
        globalKpi.data!.snapshot_id,
        globalBil.data!.snapshot_id,
        adjRes.data!.snapshot_id,
      ]);
    expect(audTrace?.length).toBe(5);

    const { data: dhpReadQy } = await hubDhp
      .from('persons')
      .select('person_id')
      .in('person_id', [uv2Pid, uv3Pid]);
    expect(dhpReadQy).toEqual([]);
  });
});
