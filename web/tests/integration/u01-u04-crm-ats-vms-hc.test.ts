import { describe, it, expect, afterAll } from 'vitest';
import {
  adminClient,
  callRpc,
  createAnonClient,
  FixtureTracker,
  restoreBaselineSettings,
  signInAs,
  uniqueId,
} from './setup';

describe('U01-U04: CRM, JD Versions, ATS, D1 Maker-Checker, VMS Partners & Worker Passport / Job Fit', () => {
  const tracker = new FixtureTracker();

  afterAll(async () => {
    await tracker.cleanup();
  });

  // --------------------------------------------------------------------------
  // U01: CRM & JD Versions (TC-U01-01 .. TC-U01-05)
  // --------------------------------------------------------------------------
  it('TC-U01-01: ACT-01 creates Customer/Site/Contact/Campaign/Requisition in HUB-DHP; HUB-QY user is DENYed cross-hub', async () => {
    const bd = await signInAs('ACT-01');
    const hubQy = await signInAs('ACT-02-QY');

    const custId = uniqueId('TEST-U01-KH');
    const siteId = uniqueId('TEST-U01-SITE');
    const contactId = uniqueId('TEST-U01-CC');
    const campId = uniqueId('TEST-U01-CMP');
    const reqId = uniqueId('TEST-U01-REQ');

    tracker.track('customers', custId);
    tracker.track('requisitions', reqId);

    const cRes = await callRpc<{ ok: boolean; entity_id: string }>(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'customer',
      p_payload: {
        customer_id: custId,
        code: custId,
        name: 'TEST-U01 VinaTech Isolation Co',
        industry: 'Electronics',
        hub_id: 'HUB-DHP',
        tax_code: '0209998881',
        verification_source: 'INTERNAL_KYB',
      },
    });
    expect(cRes.error).toBeNull();
    expect(cRes.data?.ok).toBe(true);

    const sRes = await callRpc<{ ok: boolean }>(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'site',
      p_payload: {
        site_id: siteId,
        customer_id: custId,
        hub_id: 'HUB-DHP',
        name: 'TEST-U01 Factory Site',
        address: 'VSIP Hai Phong',
      },
    });
    expect(sRes.data?.ok).toBe(true);

    const ccRes = await callRpc<{ ok: boolean }>(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'customer_contact',
      p_payload: {
        contact_id: contactId,
        customer_id: custId,
        site_id: siteId,
        full_name: 'Nguyen Van Contact',
        email: 'contact@test-u01.vn',
        can_confirm_d1: true,
        can_confirm_dx: true,
        active: true,
      },
    });
    expect(ccRes.data?.ok).toBe(true);

    const cmpRes = await callRpc<{ ok: boolean }>(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'campaign',
      p_payload: {
        campaign_id: campId,
        customer_id: custId,
        hub_id: 'HUB-DHP',
        name: 'TEST-U01 Campaign',
        target_headcount: 40,
      },
    });
    expect(cmpRes.data?.ok).toBe(true);

    const rRes = await callRpc<{ ok: boolean }>(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'requisition',
      p_payload: {
        requisition_id: reqId,
        customer_id: custId,
        site_id: siteId,
        campaign_id: campId,
        hub_id: 'HUB-DHP',
        job_catalog_id: 'JOB-SMT-01',
        title: 'TEST-U01 SMT Operator',
        target_headcount: 20,
      },
    });
    expect(rRes.data?.ok).toBe(true);

    // Cross-hub isolation: HUB-QY user sees 0 rows for HUB-DHP customer and is DENYed on write
    const { data: qyRows } = await hubQy.from('customers').select('*').eq('customer_id', custId);
    expect(qyRows).toEqual([]);

    const denyWrite = await callRpc<{ ok: boolean; error_code?: string }>(hubQy, 'rpc_upsert_crm_entity', {
      p_entity_type: 'site',
      p_payload: { customer_id: custId, hub_id: 'HUB-DHP', name: 'Illegal Cross-Hub Site' },
    });
    expect(denyWrite.data?.ok).toBe(false);
    expect(denyWrite.data?.error_code).toBe('DENY');
  });

  it('TC-U01-02 & TC-U01-03 & TC-U01-04 & A01-4: JD v1->v2 migration, Maker-Checker self-confirm block, ACT-03 absent delegation, and forbidden internal fields on publication_drafts', async () => {
    const bd = await signInAs('ACT-01');
    const ops = await signInAs('ACT-03');
    const rec = await signInAs('ACT-04');
    const pm = await signInAs('ACT-12');

    const reqId = uniqueId('TEST-U01-REQ2');
    tracker.track('requisitions', reqId);

    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'requisition',
      p_payload: {
        requisition_id: reqId,
        customer_id: 'KH-01',
        site_id: 'SITE-01',
        campaign_id: 'CMP-01',
        hub_id: 'HUB-DHP',
        job_catalog_id: 'JOB-SMT-01',
        title: 'TEST-U01 JD Lifecycle Req',
        target_headcount: 10,
      },
    });

    // Create JD v1 by BD
    const jd1Res = await callRpc<{ ok: boolean; jd_version_id: string; version_number: number }>(
      bd,
      'rpc_create_jd_version',
      {
        p_requisition_id: reqId,
        p_title_vi: 'TEST-U01 JD v1',
        p_title_en: 'TEST-U01 JD v1 EN',
        p_salary_range: '10M - 12M',
        p_shift_pattern: '2 shifts',
        p_requirements: ['Age 18+'],
        p_benefits: ['BHXH'],
        p_internal_notes: 'SECRET_RATE=2.0M',
        p_change_summary: 'Initial v1',
      }
    );
    expect(jd1Res.data?.ok).toBe(true);
    const jd1Id = jd1Res.data!.jd_version_id;

    // TC-U01-03(a): Maker (ACT-01) cannot confirm own JD
    const selfConfirm = await callRpc<{ ok: boolean; error_code?: string }>(bd, 'rpc_confirm_jd_version', {
      p_jd_version_id: jd1Id,
    });
    expect(selfConfirm.data?.ok).toBe(false);
    expect(selfConfirm.data?.error_code).toBe('DENY');

    // TC-U01-03(b): When act03_absent=false, ACT-12 cannot bypass ACT-03
    await restoreBaselineSettings();
    const pmBlocked = await callRpc<{ ok: boolean; error_code?: string }>(pm, 'rpc_confirm_jd_version', {
      p_jd_version_id: jd1Id,
    });
    expect(pmBlocked.data?.ok).toBe(false);
    expect(pmBlocked.data?.error_code).toBe('DENY');

    // TC-U01-04: Cannot create publication_drafts from unconfirmed JD
    const unconfDraft = await callRpc<{ ok: boolean }>(bd, 'rpc_create_publication_draft', {
      p_jd_version_id: jd1Id,
      p_allowed_fields: ['title', 'salaryRange'],
      p_payload: {},
    });
    expect(unconfDraft.data?.ok).toBe(false);

    // ACT-03 confirms JD v1 (A01-3)
    const conf1 = await callRpc<{ ok: boolean; lifecycle_status: string }>(ops, 'rpc_confirm_jd_version', {
      p_jd_version_id: jd1Id,
    });
    expect(conf1.data?.ok).toBe(true);
    expect(conf1.data?.lifecycle_status).toBe('CONFIRMED');

    // TC-U01-04: Forbidden internal fields blocked even on CONFIRMED JD
    const badDraft1 = await callRpc<{ ok: boolean }>(bd, 'rpc_create_publication_draft', {
      p_jd_version_id: jd1Id,
      p_allowed_fields: ['title', 'internalNotes'],
      p_payload: {},
    });
    expect(badDraft1.data?.ok).toBe(false);

    const badDraft2 = await callRpc<{ ok: boolean }>(bd, 'rpc_create_publication_draft', {
      p_jd_version_id: jd1Id,
      p_allowed_fields: ['title'],
      p_payload: { internal_notes: 'SECRET_RATE' },
    });
    expect(badDraft2.data?.ok).toBe(false);

    // Valid publication draft succeeds
    const goodDraft = await callRpc<{ ok: boolean; draft_id: string }>(bd, 'rpc_create_publication_draft', {
      p_jd_version_id: jd1Id,
      p_allowed_fields: ['title', 'salaryRange', 'location'],
      p_payload: { title_vi: 'TEST-U01 Public' },
    });
    expect(goodDraft.data?.ok).toBe(true);

    // Create candidate + application on JD v1 in INTERVIEWING
    const pId = uniqueId('TEST-U01-PER');
    const appId = uniqueId('TEST-U01-APP');
    tracker.track('persons', pId);
    await adminClient.from('persons').insert({
      person_id: pId,
      code: pId,
      full_name: 'TEST-U01 Candidate',
      phone_masked: '0901***001',
      phone_hash: `hash-${pId}`,
      national_id_masked: '0310***001',
      national_id_hash: `nid-${pId}`,
      date_of_birth: '1998-01-01',
      gender: 'Nam',
      hub_id: 'HUB-DHP',
      verification_status: 'VERIFIED',
    });
    await adminClient.from('applications').insert({
      application_id: appId,
      person_id: pId,
      requisition_id: reqId,
      jd_version_id: jd1Id,
      customer_id: 'KH-01',
      hub_id: 'HUB-DHP',
      site_id: 'SITE-01',
      source_channel: 'INTERNAL_RECRUITER',
      status: 'RECEIVED',
      application_status: 'RECEIVED',
      history: [{ historyId: 'H-INIT', toStatus: 'RECEIVED', jdVersionId: jd1Id }],
    });
    await callRpc(rec, 'rpc_advance_application', {
      p_application_id: appId,
      p_to_status: 'INTERVIEWING',
      p_note: 'Interviewing on v1',
    });

    // Create JD by ACT-12 while act03_absent=true -> verify Maker-Checker blocks ACT-12 self-confirming own JD!
    await callRpc(pm, 'rpc_set_app_setting', { p_key: 'act03_absent', p_value: { enabled: true } });
    const jdSelf = await callRpc<{ ok: boolean; jd_version_id: string }>(pm, 'rpc_create_jd_version', {
      p_requisition_id: reqId,
      p_title_vi: 'TEST-U01 Self JD',
      p_title_en: 'TEST-U01 Self JD EN',
      p_salary_range: '12M',
      p_shift_pattern: 'Day',
      p_requirements: ['18+'],
      p_benefits: ['BHXH'],
      p_internal_notes: '',
      p_change_summary: 'Self maker test',
    });
    expect(jdSelf.error).toBeNull();
    expect(jdSelf.data?.ok).toBe(true);
    const selfTrig = await callRpc(pm, 'rpc_confirm_jd_version', {
      p_jd_version_id: jdSelf.data!.jd_version_id,
    });
    expect(selfTrig.error?.message).toMatch(/Maker-Checker/i);
    await callRpc(pm, 'rpc_set_app_setting', { p_key: 'act03_absent', p_value: { enabled: false } });

    // Create JD v2 by BD, then test A01-4 delegation (act03_absent = true -> ACT-12 confirms!)
    const jd2Res = await callRpc<{ ok: boolean; jd_version_id: string }>(bd, 'rpc_create_jd_version', {
      p_requisition_id: reqId,
      p_title_vi: 'TEST-U01 JD v2',
      p_title_en: 'TEST-U01 JD v2 EN',
      p_salary_range: '11M - 14M',
      p_shift_pattern: '2 shifts',
      p_requirements: ['Age 18+', 'ESD'],
      p_benefits: ['BHXH'],
      p_internal_notes: 'v2 note',
      p_change_summary: 'Upgrade v1 -> v2',
    });
    const jd2Id = jd2Res.data!.jd_version_id;

    await callRpc(pm, 'rpc_set_app_setting', { p_key: 'act03_absent', p_value: { enabled: true } });
    const conf2 = await callRpc<{ ok: boolean; lifecycle_status: string }>(pm, 'rpc_confirm_jd_version', {
      p_jd_version_id: jd2Id,
    });
    expect(conf2.data?.ok).toBe(true);
    expect(conf2.data?.lifecycle_status).toBe('CONFIRMED');
    await callRpc(pm, 'rpc_set_app_setting', { p_key: 'act03_absent', p_value: { enabled: false } });

    // Verify v1 became SUPERSEDED with superseded_by = v2
    const { data: v1Row } = await adminClient
      .from('jd_versions')
      .select('lifecycle_status, superseded_by')
      .eq('jd_version_id', jd1Id)
      .single();
    expect(v1Row?.lifecycle_status).toBe('SUPERSEDED');
    expect(v1Row?.superseded_by).toBe(jd2Id);

    // Migrate application to v2 (UC-08) -> keeps old history referencing v1
    const migRes = await callRpc<{ ok: boolean; migration_id: string }>(pm, 'rpc_migrate_application_jd', {
      p_application_id: appId,
      p_to_jd_version_id: jd2Id,
      p_reason: 'Upgrade candidate to v2',
    });
    expect(migRes.data?.ok).toBe(true);

    const { data: appAfter } = await adminClient
      .from('applications')
      .select('jd_version_id, history')
      .eq('application_id', appId)
      .single();
    expect(appAfter?.jd_version_id).toBe(jd2Id);
    const hist = appAfter?.history as Array<{ jdVersionId?: string }>;
    expect(hist.some((h) => h.jdVersionId === jd1Id)).toBe(true);
    expect(hist.some((h) => h.jdVersionId === jd2Id)).toBe(true);
  });

  it('TC-U01-05: Pausing/closing requisition auto-revokes PUBLISHED web listing, closes VMS allocations, and routes late referral to exception_queue', async () => {
    const bd = await signInAs('ACT-01');
    const ops = await signInAs('ACT-03');
    const gmd = await signInAs('ACT-09');
    const legal = await signInAs('ACT-11');
    const pm = await signInAs('ACT-12');
    const vms = await signInAs('ACT-06');

    const reqId = uniqueId('TEST-U01-REQ5');
    const pubId = uniqueId('TEST-U01-PUB5');
    const pId = uniqueId('TEST-U01-PER5');
    tracker.track('requisitions', reqId);
    tracker.track('web_publications', pubId);
    tracker.track('persons', pId);

    await callRpc(bd, 'rpc_upsert_crm_entity', {
      p_entity_type: 'requisition',
      p_payload: {
        requisition_id: reqId,
        customer_id: 'KH-01',
        site_id: 'SITE-01',
        campaign_id: 'CMP-01',
        hub_id: 'HUB-DHP',
        title: 'TEST-U01 Pause Cascade',
        target_headcount: 15,
      },
    });
    const jdRes = await callRpc<{ ok: boolean; jd_version_id: string }>(bd, 'rpc_create_jd_version', {
      p_requisition_id: reqId,
      p_title_vi: 'TEST-U01 Cascade JD',
      p_title_en: 'TEST-U01 Cascade JD EN',
      p_salary_range: '10M',
      p_shift_pattern: 'Day',
      p_requirements: ['18+'],
      p_benefits: ['BHXH'],
    });
    const jdId = jdRes.data!.jd_version_id;
    await callRpc(ops, 'rpc_confirm_jd_version', { p_jd_version_id: jdId });

    // Publish web listing
    await callRpc(gmd, 'rpc_publish_web_listing', {
      p_publication_id: pubId,
      p_action: 'CREATE_DRAFT',
      p_payload: {
        jd_version_id: jdId,
        requisition_id: reqId,
        hub_id: 'HUB-DHP',
        title_vi: 'TEST-U01 Web Listing',
        title_en: 'TEST-U01 Web Listing EN',
      },
    });
    await callRpc(gmd, 'rpc_publish_web_listing', { p_publication_id: pubId, p_action: 'SUBMIT_REVIEW' });
    await callRpc(legal, 'rpc_publish_web_listing', { p_publication_id: pubId, p_action: 'LEGAL_APPROVE' });
    const pubRes = await callRpc<{ ok: boolean; status: string }>(pm, 'rpc_publish_web_listing', {
      p_publication_id: pubId,
      p_action: 'PUBLISH',
    });
    expect(pubRes.data?.status).toBe('PUBLISHED');

    // Open VMS allocation
    const alcRes = await callRpc<{ ok: boolean; allocation_id: string }>(vms, 'rpc_create_allocation', {
      p_requisition_id: reqId,
      p_partner_id: 'DT-A',
      p_target_quota: 5,
    });
    expect(alcRes.data?.ok).toBe(true);
    const alcId = alcRes.data!.allocation_id;

    // Pause requisition -> auto-revokes web listing + closes allocation
    const pauseRes = await callRpc<{
      ok: boolean;
      revoked_publications: number;
      closed_allocations: number;
    }>(bd, 'rpc_toggle_requisition_status', {
      p_requisition_id: reqId,
      p_status: 'PAUSED',
    });
    expect(pauseRes.data?.ok).toBe(true);
    expect(pauseRes.data?.revoked_publications).toBeGreaterThanOrEqual(1);
    expect(pauseRes.data?.closed_allocations).toBeGreaterThanOrEqual(1);

    const { data: pubAfter } = await adminClient
      .from('web_publications')
      .select('status')
      .eq('publication_id', pubId)
      .single();
    expect(pubAfter?.status).toBe('REVOKED');

    const { data: alcAfter } = await adminClient
      .from('allocations')
      .select('status')
      .eq('allocation_id', alcId)
      .single();
    expect(alcAfter?.status).toBe('CLOSED');

    // Late referral -> exception_queue
    await adminClient.from('persons').insert({
      person_id: pId,
      code: pId,
      full_name: 'TEST-U01 Late Referral',
      phone_masked: '0902***002',
      phone_hash: `hash-${pId}`,
      national_id_masked: '0310***002',
      national_id_hash: `nid-${pId}`,
      date_of_birth: '1997-05-05',
      gender: 'Nam',
      hub_id: 'HUB-DHP',
      verification_status: 'VERIFIED',
    });

    const lateRef = await callRpc<{ ok: boolean; routed_to_exception: boolean; exception_id: string }>(
      vms,
      'rpc_record_referral',
      {
        p_allocation_id: alcId,
        p_person_id: pId,
        p_evidence_id: 'EV-DISP-A',
      }
    );
    expect(lateRef.data?.ok).toBe(true);
    expect(lateRef.data?.routed_to_exception).toBe(true);
    expect(lateRef.data?.exception_id).toBeTruthy();
  });

  // --------------------------------------------------------------------------
  // U02: ATS, Duplicate Merge/Revert, Reschedule, Terminal Block & D1 (TC-U02-01 .. 06)
  // --------------------------------------------------------------------------
  it('TC-U02-01 & TC-U02-02: 1 person_id with 2 applications, PENDING_VERIFICATION duplicate, merge + revertMerge', async () => {
    const anon = createAnonClient();
    const rec = await signInAs('ACT-04');
    const ops = await signInAs('ACT-03');

    const phone = '0919' + Math.floor(100000 + Math.random() * 899999);
    const nid = '031098' + Math.floor(100000 + Math.random() * 899999);

    // Migration 0017: direct anon EXECUTE on rpc_submit_public_application is revoked;
    // integration tests simulate the verified Edge Function via adminClient (service_role).
    const sub1 = await callRpc<{ ok: boolean; submission_id: string }>(adminClient, 'rpc_submit_public_application', {
      p_publication_id: 'PUB-01',
      p_full_name: 'TEST-U02 Nguyen Van Hai',
      p_phone: phone,
      p_consent_accepted: true,
      p_idempotency_key: uniqueId('IDEM-U02-1'),
    });
    expect(sub1.data?.ok).toBe(true);

    const sub2 = await callRpc<{ ok: boolean; submission_id: string }>(adminClient, 'rpc_submit_public_application', {
      p_publication_id: 'PUB-02',
      p_full_name: 'TEST-U02 Nguyen Van Hai',
      p_phone: phone,
      p_consent_accepted: true,
      p_idempotency_key: uniqueId('IDEM-U02-2'),
    });
    expect(sub2.data?.ok).toBe(true);

    const v1 = await callRpc<{ ok: boolean; person_id: string; application_id: string }>(
      rec,
      'rpc_verify_person_and_application',
      {
        p_submission_id: sub1.data!.submission_id,
        p_full_name: 'TEST-U02 Nguyen Van Hai',
        p_phone: phone,
        p_national_id: nid,
        p_date_of_birth: '1998-03-15',
      }
    );
    expect(v1.data?.ok).toBe(true);
    const personId = v1.data!.person_id;
    tracker.track('persons', personId);

    const v2 = await callRpc<{ ok: boolean; person_id: string; application_id: string }>(
      rec,
      'rpc_verify_person_and_application',
      {
        p_submission_id: sub2.data!.submission_id,
        p_full_name: 'TEST-U02 Nguyen Van Hai',
        p_phone: phone,
        p_national_id: nid,
        p_date_of_birth: '1998-03-15',
      }
    );
    expect(v2.data?.ok).toBe(true);
    expect(v2.data?.person_id).toBe(personId); // Same person_id attached to 2 applications!

    const { count: appCount } = await adminClient
      .from('applications')
      .select('application_id', { count: 'exact', head: true })
      .eq('person_id', personId);
    expect(appCount).toBe(2);

    // 3rd submission with SAME phone but NO national_id -> creates PENDING_VERIFICATION + duplicate_candidates
    const sub3 = await callRpc<{ ok: boolean; submission_id: string }>(adminClient, 'rpc_submit_public_application', {
      p_publication_id: 'PUB-01',
      p_full_name: 'TEST-U02 Shared Phone',
      p_phone: phone,
      p_consent_accepted: true,
      p_idempotency_key: uniqueId('IDEM-U02-3'),
    });
    const v3 = await callRpc<{
      ok: boolean;
      person_id: string;
      application_id: string;
      duplicate_candidate_id: string;
      verification_status: string;
    }>(rec, 'rpc_verify_person_and_application', {
      p_submission_id: sub3.data!.submission_id,
      p_full_name: 'TEST-U02 Shared Phone',
      p_phone: phone,
      p_national_id: null,
    });
    expect(v3.data?.ok).toBe(true);
    expect(v3.data?.verification_status).toBe('PENDING_VERIFICATION');
    expect(v3.data?.duplicate_candidate_id).toBeTruthy();
    const dupPersonId = v3.data!.person_id;
    const dupAppId = v3.data!.application_id;
    tracker.track('persons', dupPersonId);

    // TC-U02-02: Merge then revertMerge
    const mrgRes = await callRpc<{ ok: boolean; merge_id: string }>(ops, 'rpc_resolve_duplicate', {
      p_candidate_id: v3.data!.duplicate_candidate_id,
      p_decision: 'MERGED',
      p_reason: 'Test merge duplicate',
    });
    expect(mrgRes.data?.ok).toBe(true);
    const mergeId = mrgRes.data!.merge_id;

    const { data: movedApp } = await adminClient
      .from('applications')
      .select('person_id')
      .eq('application_id', dupAppId)
      .single();
    expect(movedApp?.person_id).toBe(personId);

    const revRes = await callRpc<{ ok: boolean; reverted_by_approval_id: string }>(ops, 'rpc_revert_merge', {
      p_merge_id: mergeId,
      p_reason: 'False duplicate - revert merge',
    });
    expect(revRes.data?.ok).toBe(true);
    expect(revRes.data?.reverted_by_approval_id).toBeTruthy();

    const { data: restoredApp } = await adminClient
      .from('applications')
      .select('person_id')
      .eq('application_id', dupAppId)
      .single();
    expect(restoredApp?.person_id).toBe(dupPersonId);
  });

  it('TC-U02-03 & TC-U02-04: NO_SHOW reschedule link + block all 5 terminal states -> D1_CONFIRMED', async () => {
    const rec = await signInAs('ACT-04');
    const ons = await signInAs('ACT-05');

    const pId = uniqueId('TEST-U02-PER');
    tracker.track('persons', pId);
    await adminClient.from('persons').insert({
      person_id: pId,
      code: pId,
      full_name: 'TEST-U02 Pipeline Worker',
      phone_masked: '0904***222',
      phone_hash: `hash-${pId}`,
      national_id_masked: '0310***222',
      national_id_hash: `nid-${pId}`,
      date_of_birth: '1997-01-01',
      gender: 'Nam',
      hub_id: 'HUB-DHP',
      verification_status: 'VERIFIED',
    });

    const appMain = uniqueId('TEST-U02-APP-MAIN');
    await adminClient.from('applications').insert({
      application_id: appMain,
      person_id: pId,
      requisition_id: 'REQ-01',
      jd_version_id: 'JDV-01-V1',
      customer_id: 'KH-01',
      hub_id: 'HUB-DHP',
      site_id: 'SITE-01',
      source_channel: 'INTERNAL_RECRUITER',
      status: 'RECEIVED',
      application_status: 'RECEIVED',
    });

    await callRpc(rec, 'rpc_advance_application', { p_application_id: appMain, p_to_status: 'SCREENING' });
    const iv1 = await callRpc<{ ok: boolean; appointment_id: string }>(rec, 'rpc_advance_application', {
      p_application_id: appMain,
      p_to_status: 'INTERVIEWING',
      p_note: 'Interview 1',
    });
    expect(iv1.data?.appointment_id).toBeTruthy();

    await callRpc(rec, 'rpc_advance_application', { p_application_id: appMain, p_to_status: 'NO_SHOW' });
    const iv2 = await callRpc<{ ok: boolean; appointment_id: string }>(rec, 'rpc_advance_application', {
      p_application_id: appMain,
      p_to_status: 'INTERVIEWING',
      p_note: 'Rescheduled interview 2',
      p_payload: { rescheduled_from_id: iv1.data!.appointment_id },
    });
    expect(iv2.data?.appointment_id).toBeTruthy();

    const { data: appts } = await adminClient
      .from('interview_appointments')
      .select('appointment_id, rescheduled_from_id')
      .eq('application_id', appMain)
      .order('appointment_no', { ascending: true });
    expect(appts?.length).toBe(2);
    expect(appts?.[1].rescheduled_from_id).toBe(iv1.data!.appointment_id);

    await callRpc(rec, 'rpc_advance_application', {
      p_application_id: appMain,
      p_to_status: 'OFFERED',
      p_payload: { offer_salary: 11500000 },
    });
    const acc = await callRpc<{ ok: boolean; application_status: string }>(rec, 'rpc_advance_application', {
      p_application_id: appMain,
      p_to_status: 'OFFER_ACCEPTED',
    });
    expect(acc.data?.application_status).toBe('OFFER_ACCEPTED');

    // TC-U02-04: Block all 5 terminal states -> D1_CONFIRMED
    const terminals = ['REJECTED', 'WITHDRAWN', 'OFFER_EXPIRED', 'NO_SHOW', 'MERGED'] as const;
    for (const st of terminals) {
      const termAppId = uniqueId(`TEST-U02-${st}`);
      await adminClient.from('applications').insert({
        application_id: termAppId,
        person_id: pId,
        requisition_id: 'REQ-01',
        jd_version_id: 'JDV-01-V1',
        customer_id: 'KH-01',
        hub_id: 'HUB-DHP',
        site_id: 'SITE-01',
        source_channel: 'INTERNAL_RECRUITER',
        status: st,
        application_status: st,
      });

      const d1Block = await callRpc<{ ok: boolean; error_code?: string }>(ons, 'rpc_create_d1_proposal', {
        p_application_id: termAppId,
        p_proposed_d1_date: '2027-03-01',
        p_on_behalf_of: 'CC-01',
        p_intake_channel: 'paper_timesheet',
        p_evidence_id: 'EV-D1-01',
      });
      expect(d1Block.data?.ok).toBe(false);
      expect(d1Block.data?.error_code).toBe('CONFLICT');

      const advBlock = await callRpc<{ ok: boolean; error_code?: string }>(rec, 'rpc_advance_application', {
        p_application_id: termAppId,
        p_to_status: 'D1_CONFIRMED',
      });
      expect(advBlock.error).toBeNull();
      expect(advBlock.data?.ok).toBe(false);
      expect(advBlock.data?.error_code).toBe('TERMINAL_STATE_LOCKED');

      // Direct SQL/table update check: PostgreSQL trigger still rejects terminal -> D1_CONFIRMED
      const { error: directUpdErr } = await adminClient
        .from('applications')
        .update({ status: 'D1_CONFIRMED', application_status: 'D1_CONFIRMED' })
        .eq('application_id', termAppId);
      expect(directUpdErr?.message).toMatch(/State violation|terminal/i);

      // G2-C1 2-Hop Terminal Bypass Regression: terminal -> OFFER_ACCEPTED must be rejected
      const twoHopBlock = await callRpc<{ ok: boolean; error_code?: string }>(rec, 'rpc_advance_application', {
        p_application_id: termAppId,
        p_to_status: 'OFFER_ACCEPTED',
      });
      expect(twoHopBlock.error).toBeNull();
      expect(twoHopBlock.data?.ok).toBe(false);
      expect(twoHopBlock.data?.error_code).toBe('TERMINAL_STATE_LOCKED');

      const { data: termRowAfter } = await adminClient
        .from('applications')
        .select('status, application_status')
        .eq('application_id', termAppId)
        .single();
      expect(termRowAfter?.status).toBe(st);
      expect(termRowAfter?.application_status).toBe(st);
    }
  });

  it('TC-U02-05 & TC-U02-06: on_behalf_of validation, Maker-Checker D1, idempotency, self-approve block & ACT-12 D1 date override', async () => {
    const ons = await signInAs('ACT-05');
    const hubDhp = await signInAs('ACT-02-DHP');
    const pm = await signInAs('ACT-12');

    const pId = uniqueId('TEST-U02-D1P');
    const appId = uniqueId('TEST-U02-D1A');
    tracker.track('persons', pId);

    await adminClient.from('persons').insert({
      person_id: pId,
      code: pId,
      full_name: 'TEST-U02 D1 Worker',
      phone_masked: '0904***333',
      phone_hash: `hash-${pId}`,
      national_id_masked: '0310***333',
      national_id_hash: `nid-${pId}`,
      date_of_birth: '1997-04-04',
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

    // TC-U02-06(b): Invalid on_behalf_of not in customer_contacts
    const badContact = await callRpc<{ ok: boolean }>(ons, 'rpc_create_d1_proposal', {
      p_application_id: appId,
      p_proposed_d1_date: '2027-03-01',
      p_on_behalf_of: 'Unknown Outsider Name',
      p_intake_channel: 'email',
      p_evidence_id: 'EV-D1-01',
    });
    expect(badContact.data?.ok).toBe(false);

    // TC-U02-06(a): ACT-02 creates D1 proposal and tries to self-approve -> blocked by Maker-Checker
    const selfProp = await callRpc<{ ok: boolean; proposal_id: string }>(hubDhp, 'rpc_create_d1_proposal', {
      p_application_id: appId,
      p_proposed_d1_date: '2027-03-01',
      p_on_behalf_of: 'CC-01',
      p_intake_channel: 'email',
      p_evidence_id: 'EV-D1-01',
    });
    expect(selfProp.data?.ok).toBe(true);
    const selfDecide = await callRpc(hubDhp, 'rpc_decide_d1_proposal', {
      p_proposal_id: selfProp.data!.proposal_id,
      p_decision: 'APPROVED',
    });
    expect(selfDecide.error?.message).toMatch(/Maker-Checker/i);

    // Valid Onsite (ACT-05) D1 proposal -> Hub Coordinator (ACT-02) cannot override D1 date (TC-U02-06c)
    const idemProp = uniqueId('IDEM-PROP');
    const propRes = await callRpc<{ ok: boolean; proposal_id: string }>(ons, 'rpc_create_d1_proposal', {
      p_application_id: appId,
      p_proposed_d1_date: '2027-03-01',
      p_on_behalf_of: 'CC-01',
      p_intake_channel: 'paper_timesheet',
      p_evidence_id: 'EV-D1-01',
      p_idempotency_key: idemProp,
    });
    expect(propRes.data?.ok).toBe(true);
    const propId = propRes.data!.proposal_id;

    // Duplicate proposal idempotency check
    const propDup = await callRpc<{ ok: boolean; proposal_id: string; duplicate?: boolean }>(
      ons,
      'rpc_create_d1_proposal',
      {
        p_application_id: appId,
        p_proposed_d1_date: '2027-03-01',
        p_on_behalf_of: 'CC-01',
        p_intake_channel: 'paper_timesheet',
        p_evidence_id: 'EV-D1-01',
        p_idempotency_key: idemProp,
      }
    );
    expect(propDup.data?.proposal_id).toBe(propId);
    expect(propDup.data?.duplicate).toBe(true);

    // TC-U02-06(c): ACT-02 blocked from overriding D1 date
    const overrideBlock = await callRpc<{ ok: boolean; error_code?: string }>(hubDhp, 'rpc_decide_d1_proposal', {
      p_proposal_id: propId,
      p_decision: 'APPROVED',
      p_override_d1_date: '2027-03-02',
    });
    expect(overrideBlock.data?.ok).toBe(false);
    expect(overrideBlock.data?.error_code).toBe('DENY');

    // ACT-02 approves cleanly with idempotency_key -> creates 1 placement + 1 cohort_member + 4 checkpoints
    const idemDecide = uniqueId('IDEM-DECIDE');
    const dec1 = await callRpc<{
      ok: boolean;
      placement_id: string;
      cohort_id: string;
      cohort_member_id: string;
      duplicate: boolean;
    }>(hubDhp, 'rpc_decide_d1_proposal', {
      p_proposal_id: propId,
      p_decision: 'APPROVED',
      p_idempotency_key: idemDecide,
    });
    expect(dec1.data?.ok).toBe(true);
    expect(dec1.data?.duplicate).toBe(false);
    expect(dec1.data?.placement_id).toBeTruthy();
    tracker.track('cohorts', dec1.data!.cohort_id);

    // Idempotent replay
    const dec2 = await callRpc<{ ok: boolean; placement_id: string; duplicate: boolean }>(
      pm,
      'rpc_decide_d1_proposal',
      {
        p_proposal_id: propId,
        p_decision: 'APPROVED',
        p_idempotency_key: idemDecide,
      }
    );
    expect(dec2.data?.ok).toBe(true);
    expect(dec2.data?.duplicate).toBe(true);
    expect(dec2.data?.placement_id).toBe(dec1.data!.placement_id);

    // G2-R2: Positive ACT-12 D1 date override sets placements.d1_date
    const appOvrId = uniqueId('TEST-U02-D1OVR');
    await adminClient.from('applications').insert({
      application_id: appOvrId,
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
    const propOvr = await callRpc<{ ok: boolean; proposal_id: string }>(ons, 'rpc_create_d1_proposal', {
      p_application_id: appOvrId,
      p_proposed_d1_date: '2027-03-01',
      p_on_behalf_of: 'CC-01',
      p_intake_channel: 'paper_timesheet',
      p_evidence_id: 'EV-D1-01',
    });
    expect(propOvr.data?.ok).toBe(true);

    const decOvr = await callRpc<{ ok: boolean; placement_id: string; cohort_id: string }>(
      pm,
      'rpc_decide_d1_proposal',
      {
        p_proposal_id: propOvr.data!.proposal_id,
        p_decision: 'APPROVED',
        p_override_d1_date: '2027-03-07',
      }
    );
    expect(decOvr.error).toBeNull();
    expect(decOvr.data?.ok).toBe(true);
    expect(decOvr.data?.placement_id).toBeTruthy();
    tracker.track('cohorts', decOvr.data!.cohort_id);

    const { data: ovrPlc } = await adminClient
      .from('placements')
      .select('d1_date')
      .eq('placement_id', decOvr.data!.placement_id)
      .single();
    expect(ovrPlc?.d1_date).toBe('2027-03-07');
  });

  // --------------------------------------------------------------------------
  // U03: VMS Partners, Overlap, Multi-Partner Disputes & UC-12 -> UC-20 (TC-U03-01 .. 04)
  // --------------------------------------------------------------------------
  it('TC-U03-01..04: Partner terms overlap block, multi-partner dispute + ON_HOLD, ACT-03 assess + ACT-12 approve, UC-12->UC-20 entitlement_key', async () => {
    const anon = createAnonClient();
    const vms = await signInAs('ACT-06');
    const ops = await signInAs('ACT-03');
    const pm = await signInAs('ACT-12');
    const ons = await signInAs('ACT-05');
    const hubQy = await signInAs('ACT-02-QY');

    // TC-U03-01: Partner + non-overlapping terms + overlap block + anon blocked
    const { data: anonPartners } = await anon.from('partners').select('*');
    expect(anonPartners).toEqual([]);

    const ptAId = uniqueId('TEST-U03-DTA');
    const ptBId = uniqueId('TEST-U03-DTB');
    tracker.track('partners', ptAId);
    tracker.track('partners', ptBId);

    const t1 = await callRpc<{ ok: boolean; partner_term_id: string }>(vms, 'rpc_create_partner_term', {
      p_partner_id: ptAId,
      p_fee_rate: 500000,
      p_effective_from: '2027-01-01T00:00:00Z',
      p_effective_to: '2027-06-30T00:00:00Z',
      p_partner_payload: { partner_id: ptAId, code: ptAId, name: 'TEST Partner A', hub_ids: ['HUB-QY'] },
    });
    expect(t1.data?.ok).toBe(true);

    // Overlapping term must fail with excl_partner_terms_no_overlap
    const tOverlap = await callRpc(vms, 'rpc_create_partner_term', {
      p_partner_id: ptAId,
      p_fee_rate: 600000,
      p_effective_from: '2027-03-01T00:00:00Z',
      p_effective_to: '2027-09-01T00:00:00Z',
    });
    expect(tOverlap.error?.message).toMatch(/excl_partner_terms_no_overlap|overlap/i);

    await callRpc(vms, 'rpc_create_partner_term', {
      p_partner_id: ptBId,
      p_fee_rate: 500000,
      p_effective_from: '2027-01-01T00:00:00Z',
      p_effective_to: '2027-12-31T00:00:00Z',
      p_partner_payload: { partner_id: ptBId, code: ptBId, name: 'TEST Partner B', hub_ids: ['HUB-QY'] },
    });

    const alcA = await callRpc<{ ok: boolean; allocation_id: string }>(vms, 'rpc_create_allocation', {
      p_requisition_id: 'REQ-02',
      p_partner_id: ptAId,
      p_target_quota: 5,
    });
    const alcB = await callRpc<{ ok: boolean; allocation_id: string }>(vms, 'rpc_create_allocation', {
      p_requisition_id: 'REQ-02',
      p_partner_id: ptBId,
      p_target_quota: 5,
    });
    expect(alcA.data?.ok).toBe(true);
    expect(alcB.data?.ok).toBe(true);

    // Create candidate + application + D1 placement in HUB-QY
    const pId = uniqueId('TEST-U03-PER');
    const appId = uniqueId('TEST-U03-APP');
    tracker.track('persons', pId);

    await adminClient.from('persons').insert({
      person_id: pId,
      code: pId,
      full_name: 'TEST-U03 Disputed Candidate',
      phone_masked: '0987***999',
      phone_hash: `hash-${pId}`,
      national_id_masked: '0220***999',
      national_id_hash: `nid-${pId}`,
      date_of_birth: '1996-06-06',
      gender: 'Nam',
      hub_id: 'HUB-QY',
      verification_status: 'VERIFIED',
    });
    await adminClient.from('applications').insert({
      application_id: appId,
      person_id: pId,
      requisition_id: 'REQ-02',
      jd_version_id: 'JDV-02-V2',
      customer_id: 'KH-02',
      hub_id: 'HUB-QY',
      site_id: 'SITE-02',
      source_channel: 'PARTNER_VMS',
      status: 'OFFER_ACCEPTED',
      application_status: 'OFFER_ACCEPTED',
    });

    // Pre-existing partner charge to verify ON_HOLD trigger on dispute
    const preChg = await callRpc<{ ok: boolean; charge_id: string }>(vms, 'rpc_create_charge', {
      p_direction: 'PAYABLE_PARTNER',
      p_counterparty_id: ptAId,
      p_counterparty_name: 'TEST Partner A',
      p_hub_id: 'HUB-QY',
      p_person_id: pId,
      p_placement_id: null,
      p_object_type: 'PLACEMENT',
      p_object_ref_id: `${pId}-PRE`,
      p_fee_type: 'PARTNER_SOURCE_FEE',
      p_milestone: 'D1',
      p_amount: 500000,
    });
    expect(preChg.error).toBeNull();
    expect(preChg.data?.ok).toBe(true);

    // TC-U03-02: Both partners refer same person on REQ-02 -> keeps BOTH referrals + opens dispute + sets charge ON_HOLD
    const r1 = await callRpc<{ ok: boolean; referral_id: string; dispute_id: string | null }>(
      vms,
      'rpc_record_referral',
      { p_allocation_id: alcA.data!.allocation_id, p_person_id: pId, p_evidence_id: 'EV-DISP-A' }
    );
    expect(r1.data?.ok).toBe(true);

    const r2 = await callRpc<{ ok: boolean; referral_id: string; dispute_id: string | null }>(
      vms,
      'rpc_record_referral',
      { p_allocation_id: alcB.data!.allocation_id, p_person_id: pId, p_evidence_id: 'EV-DISP-B' }
    );
    expect(r2.data?.ok).toBe(true);
    expect(r2.data?.dispute_id).toBeTruthy();
    const disputeId = r2.data!.dispute_id!;

    const { count: refCount } = await adminClient
      .from('referrals')
      .select('referral_id', { count: 'exact', head: true })
      .eq('person_id', pId)
      .eq('requisition_id', 'REQ-02');
    expect(refCount).toBe(2);

    const { data: heldCharge } = await adminClient
      .from('charges')
      .select('charge_status')
      .eq('charge_id', preChg.data!.charge_id)
      .single();
    expect(heldCharge?.charge_status).toBe('ON_HOLD');

    // TC-U03-03: ACT-03 assesses, ACT-12 approves ptAId winner, REOPEN creates new approval
    const assess = await callRpc<{ ok: boolean; dispute_status: string }>(ops, 'rpc_decide_source_dispute', {
      p_dispute_id: disputeId,
      p_action: 'ASSESS',
      p_winner_partner_id: ptAId,
      p_reason: 'Partner A submitted earlier',
      p_evidence_id: 'EV-DISP-A',
    });
    expect(assess.data?.dispute_status).toBe('PENDING_EVIDENCE');

    const reopen = await callRpc<{ ok: boolean; dispute_status: string; approval_id: string }>(
      pm,
      'rpc_decide_source_dispute',
      { p_dispute_id: disputeId, p_action: 'REOPEN', p_reason: 'Verify timestamp again' }
    );
    expect(reopen.data?.dispute_status).toBe('REOPENED');
    expect(reopen.data?.approval_id).toBeTruthy();

    const approve = await callRpc<{ ok: boolean; dispute_status: string; decision_id: string }>(
      pm,
      'rpc_decide_source_dispute',
      {
        p_dispute_id: disputeId,
        p_action: 'APPROVE',
        p_winner_partner_id: ptAId,
        p_reason: 'Confirmed Partner A wins',
        p_evidence_id: 'EV-DISP-A',
        p_rule_version_id: 'RV-VMS-ATTR-V1',
      }
    );
    expect(approve.data?.dispute_status).toBe('DECIDED');
    expect(approve.data?.decision_id).toBeTruthy();

    // Achieve D1 for pId so UC-12 -> UC-20 creates 1 PAYABLE_PARTNER charge
    const d1p = await callRpc<{ ok: boolean; proposal_id: string }>(ons, 'rpc_create_d1_proposal', {
      p_application_id: appId,
      p_proposed_d1_date: '2027-03-20',
      p_on_behalf_of: 'CC-02',
      p_intake_channel: 'email',
      p_evidence_id: 'EV-D1-01',
    });
    const d1Dec = await callRpc<{ ok: boolean; cohort_id: string }>(hubQy, 'rpc_decide_d1_proposal', {
      p_proposal_id: d1p.data!.proposal_id,
      p_decision: 'APPROVED',
    });
    tracker.track('cohorts', d1Dec.data!.cohort_id);

    // TC-U03-04: Transfer attribution to commercial -> creates 1 PAYABLE_PARTNER DOCUMENT_REVIEW charge
    const tr1 = await callRpc<{ ok: boolean; charge_id: string }>(
      vms,
      'rpc_transfer_attribution_to_commercial',
      { p_dispute_id: disputeId }
    );
    expect(tr1.data?.ok).toBe(true);
    expect(tr1.data?.charge_id).toBeTruthy();

    const { data: chgRow } = await adminClient
      .from('charges')
      .select('direction, counterparty_id, charge_status, amount')
      .eq('charge_id', tr1.data!.charge_id)
      .single();
    expect(chgRow?.direction).toBe('PAYABLE_PARTNER');
    expect(chgRow?.counterparty_id).toBe(ptAId);
    expect(chgRow?.charge_status).toBe('DOCUMENT_REVIEW');
    expect(chgRow?.amount).toBe(500000);

    // Attempting to create duplicate charge for Partner B (same REFERRAL object_ref_id) is blocked by entitlement_key!
    const dupB = await callRpc(vms, 'rpc_create_charge', {
      p_direction: 'PAYABLE_PARTNER',
      p_counterparty_id: ptBId,
      p_counterparty_name: 'TEST Partner B',
      p_hub_id: 'HUB-QY',
      p_person_id: pId,
      p_placement_id: null,
      p_object_type: 'REFERRAL',
      p_object_ref_id: `${pId}-REQ-02`,
      p_fee_type: 'PARTNER_SOURCE_FEE',
      p_milestone: 'D1',
      p_amount: 500000,
    });
    expect(dupB.error?.message).toMatch(/uq_charges_entitlement|duplicate/i);
  });

  // --------------------------------------------------------------------------
  // U04: Worker Passport, Rubric 25/25/25/25, Job Fit Whitelist & HC-04 (TC-U04-01 .. 05)
  // --------------------------------------------------------------------------
  it('TC-U04-01..05: Expired & SUPPORT_ONLY/RESTRICTED/UNCLASSIFIED excluded from v_job_fit_eligible_evidences, Rubric v1->v2, Job Fit breakdown, ACT-03 review, 3 separated tables', async () => {
    const rec = await signInAs('ACT-04');
    const ops = await signInAs('ACT-03');
    const pm = await signInAs('ACT-12');

    const pId = uniqueId('TEST-U04-PER');
    const appId = uniqueId('TEST-U04-APP');
    tracker.track('persons', pId);

    await adminClient.from('persons').insert({
      person_id: pId,
      code: pId,
      full_name: 'TEST-U04 Passport Worker',
      phone_masked: '0904***444',
      phone_hash: `hash-${pId}`,
      national_id_masked: '0310***444',
      national_id_hash: `nid-${pId}`,
      date_of_birth: '1997-07-07',
      gender: 'Nữ',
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
      status: 'RECEIVED',
      application_status: 'RECEIVED',
    });

    // TC-U04-01: Expired vs valid skill evidence
    const yesterday = new Date(Date.now() - 86400_000).toISOString().slice(0, 10);
    const nextMonth = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);

    const expSkill = await callRpc<{ ok: boolean; evidence_id: string }>(rec, 'rpc_upsert_passport_skill', {
      p_person_id: pId,
      p_skill_code: 'SOLDER-01',
      p_skill_name: 'Soldering Expired',
      p_level: 'INTERMEDIATE',
      p_verify: true,
      p_evidence_payload: {
        title: 'Expired Cert',
        allowed_use: 'JOB_FIT_ELIGIBLE',
        valid_from: '2024-01-01',
        valid_to: yesterday,
      },
    });
    expect(expSkill.data?.ok).toBe(true);

    const validSkill = await callRpc<{ ok: boolean; evidence_id: string }>(rec, 'rpc_upsert_passport_skill', {
      p_person_id: pId,
      p_skill_code: 'ESD-SAFE',
      p_skill_name: 'ESD Valid',
      p_level: 'ADVANCED',
      p_verify: true,
      p_evidence_payload: {
        title: 'Valid ESD Cert',
        allowed_use: 'JOB_FIT_ELIGIBLE',
        valid_from: '2026-01-01',
        valid_to: nextMonth,
      },
    });
    expect(validSkill.data?.ok).toBe(true);

    // TC-U04-05: Insert SUPPORT_ONLY, RESTRICTED, UNCLASSIFIED evidences
    const evSup = uniqueId('TEST-EV-SUP');
    const evRes = uniqueId('TEST-EV-RES');
    const evUnc = uniqueId('TEST-EV-UNC');
    await adminClient.from('evidences').insert([
      {
        evidence_id: evSup,
        person_id: pId,
        object_ref_id: pId,
        category: 'SUPPORT_COMPLAINT',
        title: 'Support Complaint',
        allowed_use: 'SUPPORT_ONLY',
        verification_status: 'VERIFIED',
        uploaded_by: 'usr-ons-01',
      },
      {
        evidence_id: evRes,
        person_id: pId,
        object_ref_id: pId,
        category: 'ID_CARD',
        title: 'Restricted ID',
        allowed_use: 'RESTRICTED',
        verification_status: 'VERIFIED',
        uploaded_by: 'usr-rec-01',
      },
      {
        evidence_id: evUnc,
        person_id: pId,
        object_ref_id: pId,
        category: 'OTHER',
        title: 'Unclassified Doc',
        allowed_use: 'UNCLASSIFIED',
        verification_status: 'VERIFIED',
        uploaded_by: 'usr-rec-01',
      },
    ]);

    // Check v_job_fit_eligible_evidences whitelist view
    const { data: wlRows } = await rec
      .from('v_job_fit_eligible_evidences')
      .select('evidence_id')
      .eq('person_id', pId);
    const wlIds = (wlRows ?? []).map((r: { evidence_id: string }) => r.evidence_id);
    expect(wlIds).toContain(validSkill.data!.evidence_id);
    expect(wlIds).not.toContain(expSkill.data!.evidence_id);
    expect(wlIds).not.toContain(evSup);
    expect(wlIds).not.toContain(evRes);
    expect(wlIds).not.toContain(evUnc);

    // TC-U04-02: Rubric v1 (25/25/25/25) -> non-overlapping v2 + overlap blocked
    const rubGrp = uniqueId('TEST-GRP');
    const r1 = await callRpc<{ ok: boolean; rubric_id: string }>(ops, 'rpc_update_rubric', {
      p_action: 'CREATE',
      p_payload: {
        name: 'TEST Rubric v1',
        version: 'v1.0',
        occupation_group: rubGrp,
        skill_weight: 25,
        effort_weight: 25,
        responsibility_weight: 25,
        condition_weight: 25,
        effective_from: '2027-01-01',
        effective_to: '2027-06-30',
      },
    });
    expect(r1.data?.ok).toBe(true);
    await callRpc(pm, 'rpc_update_rubric', {
      p_action: 'APPROVE',
      p_payload: { rubric_id: r1.data!.rubric_id },
    });
    const scoreV1 = await callRpc<{ ok: boolean; job_value_id: string }>(ops, 'rpc_update_rubric', {
      p_action: 'SCORE_JOB',
      p_payload: {
        rubric_id: r1.data!.rubric_id,
        job_id: 'JOB-SMT-01',
        skill_score: 25,
        effort_score: 25,
        responsibility_score: 25,
        condition_score: 25,
      },
    });
    expect(scoreV1.data?.ok).toBe(true);

    // Overlapping rubric v2 fails
    const rOverlap = await callRpc<{ ok: boolean; rubric_id: string }>(ops, 'rpc_update_rubric', {
      p_action: 'CREATE',
      p_payload: {
        name: 'TEST Rubric Overlap',
        version: 'v2.0',
        occupation_group: rubGrp,
        skill_weight: 30,
        effort_weight: 20,
        responsibility_weight: 25,
        condition_weight: 25,
        effective_from: '2027-03-01',
        effective_to: '2027-12-31',
      },
    });
    const appOverlap = await callRpc(pm, 'rpc_update_rubric', {
      p_action: 'APPROVE',
      p_payload: { rubric_id: rOverlap.data!.rubric_id },
    });
    expect(appOverlap.error?.message).toMatch(/excl_job_rubrics_no_overlap|overlap/i);

    // Non-overlapping v2 succeeds
    const r2 = await callRpc<{ ok: boolean; rubric_id: string }>(ops, 'rpc_update_rubric', {
      p_action: 'CREATE',
      p_payload: {
        name: 'TEST Rubric v2',
        version: 'v2.0',
        occupation_group: rubGrp,
        skill_weight: 30,
        effort_weight: 20,
        responsibility_weight: 25,
        condition_weight: 25,
        effective_from: '2027-07-01',
        effective_to: '2027-12-31',
      },
    });
    const appV2 = await callRpc<{ ok: boolean; status: string }>(pm, 'rpc_update_rubric', {
      p_action: 'APPROVE',
      p_payload: { rubric_id: r2.data!.rubric_id },
    });
    expect(appV2.data?.status).toBe('ACTIVE');

    // G2-C2: Negative rubric weights rejected on CREATE & UPDATE_WEIGHTS even when sum = 100
    const negCreate = await callRpc<{ ok: boolean; error_code?: string }>(ops, 'rpc_update_rubric', {
      p_action: 'CREATE',
      p_payload: {
        name: 'TEST Negative Rubric',
        version: 'v9.0',
        occupation_group: uniqueId('TEST-NEG'),
        skill_weight: -20,
        effort_weight: 60,
        responsibility_weight: 30,
        condition_weight: 30,
      },
    });
    expect(negCreate.data?.ok).toBe(false);
    expect(negCreate.data?.error_code).toBe('INVALID_WEIGHTS');

    const negUpdate = await callRpc<{ ok: boolean; error_code?: string }>(ops, 'rpc_update_rubric', {
      p_action: 'UPDATE_WEIGHTS',
      p_payload: {
        rubric_id: r2.data!.rubric_id,
        skill_weight: -10,
        effort_weight: 50,
        responsibility_weight: 30,
        condition_weight: 30,
      },
    });
    expect(negUpdate.data?.ok).toBe(false);
    expect(negUpdate.data?.error_code).toBe('INVALID_WEIGHTS');

    // TC-U04-03 & TC-U04-04: Run Job Fit + review preserves initial total_score
    const fitRes = await callRpc<{
      ok: boolean;
      fit_id: string;
      total_score: number;
      whitelisted_count: number;
      excluded_count: number;
    }>(rec, 'rpc_run_job_fit', { p_application_id: appId });
    expect(fitRes.data?.ok).toBe(true);
    expect(fitRes.data?.whitelisted_count).toBe(1);
    expect(fitRes.data?.excluded_count).toBe(4); // expired + SUPPORT_ONLY + RESTRICTED + UNCLASSIFIED

    const { data: items } = await adminClient
      .from('job_fit_result_items')
      .select('criterion_type, explanation')
      .eq('fit_id', fitRes.data!.fit_id);
    const types = (items ?? []).map((i: { criterion_type: string }) => i.criterion_type);
    expect(types).toContain('MANDATORY');
    expect(types).toContain('PREFERRED');
    expect(types).toContain('MISSING_EVIDENCE');

    const origScore = fitRes.data!.total_score;
    const revRes = await callRpc<{ ok: boolean; review_id: string }>(ops, 'rpc_review_job_fit', {
      p_fit_id: fitRes.data!.fit_id,
      p_recommendation: 'CONDITIONAL',
      p_reason: 'Ops Lead review override',
    });
    expect(revRes.data?.ok).toBe(true);

    const { data: fitAfter } = await adminClient
      .from('job_fit_results')
      .select('total_score, fit_level')
      .eq('fit_id', fitRes.data!.fit_id)
      .single();
    expect(fitAfter?.total_score).toBe(origScore);
    expect(fitAfter?.fit_level).toBe('CONDITIONAL');

    // TC-U04-05: Quality result in separate table
    const qrRes = await callRpc<{ ok: boolean; quality_result_id: string }>(rec, 'rpc_record_quality_result', {
      p_application_id: appId,
      p_quality_rule_id: 'QRS-01',
      p_doc_completeness: 95,
      p_sla_compliance: 92,
      p_grade: 'A',
    });
    expect(qrRes.data?.ok).toBe(true);
  });
});
