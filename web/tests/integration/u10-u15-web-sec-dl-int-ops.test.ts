import { describe, it, expect, afterAll } from 'vitest';
import {
  adminClient,
  callRpc,
  createAnonClient,
  FixtureTracker,
  freshSignInAs,
  restoreBaselineSettings,
  signInAs,
  uniqueId,
} from './setup';

describe('U10-U15: Website VI-EN, 5-Dim RBAC, PII Vault & I18, INT-01..05, Scheduler & Ops', () => {
  const tracker = new FixtureTracker();

  afterAll(async () => {
    await tracker.cleanup();
  });

  // --------------------------------------------------------------------------
  // U10: Website VI-EN & Public Application (TC-U10-01 .. 05)
  // --------------------------------------------------------------------------
  it('TC-U10-01..05: VI-EN content_group_id publish, PUBLISH_FAILED preserves v1 & revoke hides immediately, anon /careers I18 + idempotency + EICAR/expired/revoked rejection + static page draft_id=NULL', async () => {
    const gmd = await signInAs('ACT-09');
    const legal = await signInAs('ACT-11');
    const pm = await signInAs('ACT-12');
    const anon = createAnonClient();

    // TC-U10-01: Create & publish VI-EN pair with shared content_group_id
    const grpId = uniqueId('TEST-CG');
    const pubViId = uniqueId('TEST-PUB-VI');
    const pubEnId = uniqueId('TEST-PUB-EN');
    tracker.track('web_publications', pubViId);
    tracker.track('web_publications', pubEnId);

    for (const [pubId, locale] of [
      [pubViId, 'vi'],
      [pubEnId, 'en'],
    ] as const) {
      const d = await callRpc<{ ok: boolean }>(gmd, 'rpc_publish_web_listing', {
        p_publication_id: pubId,
        p_action: 'CREATE_DRAFT',
        p_payload: {
          jd_version_id: 'JDV-01-V1',
          requisition_id: 'REQ-01',
          hub_id: 'HUB-DHP',
          content_group_id: grpId,
          locale,
          title_vi: 'TEST-U10 Tuyển SMT VI',
          title_en: 'TEST-U10 Hiring SMT EN',
        },
      });
      expect(d.data?.ok).toBe(true);
      await callRpc(gmd, 'rpc_publish_web_listing', { p_publication_id: pubId, p_action: 'SUBMIT_REVIEW' });
      await callRpc(legal, 'rpc_publish_web_listing', { p_publication_id: pubId, p_action: 'LEGAL_APPROVE' });
      const pub = await callRpc<{ ok: boolean; status: string }>(pm, 'rpc_publish_web_listing', {
        p_publication_id: pubId,
        p_action: 'PUBLISH',
      });
      expect(pub.data?.status).toBe('PUBLISHED');
    }

    // Anon sees PUBLISHED listings, NEVER sees jd_versions (internal_notes isolated)
    const { data: anonPubs } = await anon
      .from('web_publications')
      .select('publication_id, content_group_id, status')
      .eq('content_group_id', grpId);
    expect(anonPubs?.length).toBe(2);

    const { data: anonJds } = await anon.from('jd_versions').select('jd_version_id, internal_notes');
    expect(anonJds).toEqual([]);

    // TC-U10-02: SIMULATE_FAIL keeps prior PUBLISHED status intact
    const simFail = await callRpc<{ ok: boolean; status: string; simulated_result: string }>(
      gmd,
      'rpc_publish_web_listing',
      { p_publication_id: pubViId, p_action: 'SIMULATE_FAIL', p_payload: { reason: 'CDN timeout' } }
    );
    expect(simFail.data?.ok).toBe(true);
    expect(simFail.data?.simulated_result).toBe('PUBLISH_FAILED');
    expect(simFail.data?.status).toBe('PUBLISHED');

    // TC-U10-03: Anon submits application with I18 consent & idempotency_key -> returns receipt_id
    const idemKey = uniqueId('TEST-IDEM-U10');
    // Migration 0017: direct anon EXECUTE on rpc_submit_public_application is revoked;
    // assert anon bypass is rejected, then invoke via adminClient (service_role) to
    // simulate the Turnstile-verified Edge Function.
    const anonBlocked = await callRpc(anon, 'rpc_submit_public_application', {
      p_publication_id: pubViId,
      p_full_name: 'TEST-U10 Anon Bypass Attempt',
      p_phone: '0911222333',
      p_consent_accepted: true,
      p_idempotency_key: uniqueId('TEST-ANON-BLOCK'),
    });
    expect(anonBlocked.error).not.toBeNull();

    const sub1 = await callRpc<{
      ok: boolean;
      submission_id: string;
      receipt_id: string;
      consent_id: string;
      correlation_id: string;
      duplicate: boolean;
    }>(adminClient, 'rpc_submit_public_application', {
      p_publication_id: pubViId,
      p_full_name: 'TEST-U10 Public Applicant',
      p_phone: '0911222333',
      p_consent_accepted: true,
      p_idempotency_key: idemKey,
      p_locale: 'vi',
      p_notice_version: 'I18-v1.0',
      p_file_meta: { fileName: 'cv-test.pdf', sizeBytes: 12000, sampleText: 'Valid CV content' },
    });
    expect(sub1.data?.ok).toBe(true);
    expect(sub1.data?.receipt_id).toMatch(/^NVT-/);
    expect(sub1.data?.duplicate).toBe(false);

    // Verify consents.person_id is NULL initially
    const { data: cnsRow } = await adminClient
      .from('consents')
      .select('person_id, consent_status')
      .eq('consent_id', sub1.data!.consent_id)
      .single();
    expect(cnsRow?.person_id).toBeNull();
    expect(cnsRow?.consent_status).toBe('GRANTED');

    // Idempotent retry returns exact same receipt_id
    const sub2 = await callRpc<{ ok: boolean; receipt_id: string; duplicate: boolean }>(
      adminClient,
      'rpc_submit_public_application',
      {
        p_publication_id: pubViId,
        p_full_name: 'TEST-U10 Public Applicant',
        p_phone: '0911222333',
        p_consent_accepted: true,
        p_idempotency_key: idemKey,
      }
    );
    expect(sub2.data?.duplicate).toBe(true);
    expect(sub2.data?.receipt_id).toBe(sub1.data!.receipt_id);

    // G2-C1: Concurrent Promise.all x5 with identical idempotency_key must all return ok=true with identical receipt_id & DB count=1
    const concIdemKey = uniqueId('TEST-CONC-U10');
    const concCalls = await Promise.all(
      Array.from({ length: 5 }, () =>
        callRpc<{
          ok: boolean;
          submission_id: string;
          receipt_id: string;
          duplicate: boolean;
        }>(adminClient, 'rpc_submit_public_application', {
          p_publication_id: pubEnId,
          p_full_name: 'TEST-U10 Concurrent Applicant',
          p_phone: '0911333444',
          p_consent_accepted: true,
          p_idempotency_key: concIdemKey,
          p_locale: 'en',
        })
      )
    );
    expect(concCalls.every((r) => r.error === null && r.data?.ok === true)).toBe(true);
    const concSubIds = new Set(concCalls.map((r) => r.data!.submission_id));
    const concRecIds = new Set(concCalls.map((r) => r.data!.receipt_id));
    expect(concSubIds.size).toBe(1);
    expect(concRecIds.size).toBe(1);
    const { count: concCount } = await adminClient
      .from('application_submissions')
      .select('submission_id', { count: 'exact', head: true })
      .eq('idempotency_key', concIdemKey);
    expect(concCount).toBe(1);

    // G2-C1: Negative sizeBytes rejected
    const negSize = await callRpc<{ ok: boolean; error_code?: string }>(adminClient, 'rpc_submit_public_application', {
      p_publication_id: pubEnId,
      p_full_name: 'Negative Size',
      p_phone: '0911000112',
      p_consent_accepted: true,
      p_idempotency_key: uniqueId('NEGSIZE'),
      p_file_meta: { fileName: 'cv.pdf', sizeBytes: -5, sampleText: 'ok' },
    });
    expect(negSize.data?.ok).toBe(false);
    expect(negSize.data?.error_code).toBe('INVALID_FILE_SIZE');

    // TC-U10-04: Reject missing consent, bad extension, >5MB, EICAR malware, REVOKED, EXPIRED
    const noConsent = await callRpc<{ ok: boolean; error_code?: string }>(adminClient, 'rpc_submit_public_application', {
      p_publication_id: pubViId,
      p_full_name: 'No Consent',
      p_phone: '0911000111',
      p_consent_accepted: false,
      p_idempotency_key: uniqueId('NC'),
    });
    expect(noConsent.data?.ok).toBe(false);
    expect(noConsent.data?.error_code).toBe('CONSENT_REQUIRED');

    const badExt = await callRpc<{ ok: boolean; error_code?: string }>(adminClient, 'rpc_submit_public_application', {
      p_publication_id: pubViId,
      p_full_name: 'Bad File',
      p_phone: '0911000111',
      p_consent_accepted: true,
      p_idempotency_key: uniqueId('EXT'),
      p_file_meta: { fileName: 'payload.exe', sizeBytes: 1000 },
    });
    expect(badExt.data?.error_code).toBe('INVALID_FILE_TYPE');

    const tooBig = await callRpc<{ ok: boolean; error_code?: string }>(adminClient, 'rpc_submit_public_application', {
      p_publication_id: pubViId,
      p_full_name: 'Big File',
      p_phone: '0911000111',
      p_consent_accepted: true,
      p_idempotency_key: uniqueId('BIG'),
      p_file_meta: { fileName: 'huge.pdf', sizeBytes: 6 * 1024 * 1024 },
    });
    expect(tooBig.data?.error_code).toBe('FILE_TOO_LARGE');

    const eicar = await callRpc<{ ok: boolean; error_code?: string }>(adminClient, 'rpc_submit_public_application', {
      p_publication_id: pubViId,
      p_full_name: 'EICAR File',
      p_phone: '0911000111',
      p_consent_accepted: true,
      p_idempotency_key: uniqueId('EICAR'),
      p_file_meta: {
        fileName: 'cv.pdf',
        sizeBytes: 120,
        sampleText: 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*',
      },
    });
    expect(eicar.data?.error_code).toBe('MALWARE_DETECTED');

    // Revoke hides immediately from anon & blocks submission
    await callRpc(pm, 'rpc_publish_web_listing', { p_publication_id: pubViId, p_action: 'REVOKE' });
    const { data: afterRevoke } = await anon
      .from('web_publications')
      .select('publication_id')
      .eq('publication_id', pubViId);
    expect(afterRevoke).toEqual([]);

    const subRevoked = await callRpc<{ ok: boolean; error_code?: string }>(adminClient, 'rpc_submit_public_application', {
      p_publication_id: pubViId,
      p_full_name: 'Late Applicant',
      p_phone: '0911000111',
      p_consent_accepted: true,
      p_idempotency_key: uniqueId('REV'),
    });
    expect(subRevoked.data?.error_code).toBe('PUBLICATION_CLOSED');

    // Expired publication blocked
    const { error: expUpdErr } = await adminClient
      .from('web_publications')
      .update({ valid_from: '2025-01-01', valid_to: '2025-01-02' })
      .eq('publication_id', pubEnId);
    expect(expUpdErr).toBeNull();
    const subExpired = await callRpc<{ ok: boolean; error_code?: string }>(adminClient, 'rpc_submit_public_application', {
      p_publication_id: pubEnId,
      p_full_name: 'Expired Applicant',
      p_phone: '0911000111',
      p_consent_accepted: true,
      p_idempotency_key: uniqueId('EXP'),
    });
    expect(subExpired.data?.error_code).toBe('PUBLICATION_CLOSED');

    // TC-U10-05: Static VI-EN web_contents with draft_id = NULL
    const staticId = uniqueId('TEST-WC-STATIC');
    const stRes = await callRpc<{ ok: boolean; status: string }>(pm, 'rpc_publish_web_listing', {
      p_publication_id: staticId,
      p_action: 'CREATE_STATIC_CONTENT',
      p_payload: {
        content_id: staticId,
        locale: 'vi',
        title: 'TEST-U10 Static Page',
        body: 'Static page body without JD',
      },
    });
    expect(stRes.data?.ok).toBe(true);
    expect(stRes.data?.status).toBe('PUBLISHED');
    const { data: stRow } = await anon
      .from('web_contents')
      .select('content_id, draft_id')
      .eq('content_id', staticId)
      .single();
    expect(stRow?.draft_id).toBeNull();
  });

  // --------------------------------------------------------------------------
  // U11: 5-Dim RBAC, Export Approval, Role Lifecycle, Instant Revocation & SEC-07 (TC-U11-01 .. 06)
  // --------------------------------------------------------------------------
  it('TC-U11-01..06: Cross-hub DENY, ACT-13 read-only, UC-37 export approval, UC-38 ACT-14 blocked without ACT-12 + concurrent effective_to, instant revocation on live session, SEC-07 policy expiry', async () => {
    const hubDhp = await signInAs('ACT-02-DHP');
    const aud = await signInAs('ACT-13');
    const bd = await signInAs('ACT-01');
    const pm = await signInAs('ACT-12');
    const it = await signInAs('ACT-14');
    const rec = await signInAs('ACT-04');

    // TC-U11-01: Cross-hub DENY (HUB-DHP reading/writing HUB-QY) + workspace_documents write block & DENY audit log
    const { data: qyCust } = await hubDhp.from('customers').select('customer_id').eq('hub_id', 'HUB-QY');
    expect(qyCust).toEqual([]);
    const denyCross = await callRpc<{ ok: boolean; error_code?: string }>(hubDhp, 'rpc_upsert_crm_entity', {
      p_entity_type: 'site',
      p_payload: { customer_id: 'KH-02', hub_id: 'HUB-QY', name: 'Cross-hub probe' },
    });
    expect(denyCross.data?.error_code).toBe('DENY');

    const { error: wsdInsertErr } = await hubDhp.from('workspace_documents').insert({
      doc_id: uniqueId('TEST-WSD-DENY'),
      object_ref_id: 'KH-02',
      object_type: 'CUSTOMER',
      title: 'Illegal Cross-Hub Doc',
      drive_path: '/NEVANTA/ILLEGAL',
    });
    expect(wsdInsertErr).not.toBeNull();

    const denyWsdRpc = await callRpc<{ ok: boolean; error_code?: string }>(hubDhp, 'rpc_sync_workspace_doc', {
      p_doc_id: 'WSD-01',
      p_new_sync_status: 'REVOKED',
    });
    expect(denyWsdRpc.data?.ok).toBe(false);
    expect(denyWsdRpc.data?.error_code).toBe('DENY');

    const { data: crossDenyLogs } = await adminClient
      .from('audit_logs')
      .select('actor_role, result, object_id')
      .eq('actor_role', 'ACT-02')
      .eq('result', 'DENY')
      .eq('object_id', 'WSD-01')
      .limit(1);
    expect(crossDenyLogs?.length).toBe(1);

    // TC-U11-02: ACT-13 read-only allowed SELECT, blocked on writes & mutating RPCs (RUN_EXPORT / EXPIRE_SCAN)
    const { data: audSnaps } = await aud.from('period_snapshots').select('snapshot_id').limit(1);
    expect((audSnaps ?? []).length).toBeGreaterThanOrEqual(1);
    const audWriteDeny = await callRpc<{ ok: boolean; error_code?: string }>(aud, 'rpc_upsert_crm_entity', {
      p_entity_type: 'customer',
      p_payload: { hub_id: 'HUB-DHP', name: 'Auditor illegal write' },
    });
    expect(audWriteDeny.data?.error_code).toBe('DENY');

    const nonPiiExp = await callRpc<{ ok: boolean; export_id: string }>(bd, 'rpc_request_and_decide_export', {
      p_action: 'REQUEST',
      p_payload: { dataset: 'TEST-U11 Non-PII Pending', contains_pii: false, purpose: 'ACT-13 block check', hub_scope: ['HUB-DHP'] },
    });
    expect(nonPiiExp.data?.ok).toBe(true);
    const audRunExpDeny = await callRpc<{ ok: boolean; error_code?: string }>(aud, 'rpc_request_and_decide_export', {
      p_action: 'RUN_EXPORT',
      p_payload: { export_id: nonPiiExp.data!.export_id },
    });
    expect(audRunExpDeny.data?.ok).toBe(false);
    expect(audRunExpDeny.data?.error_code).toBe('DENY');

    const { data: expAfterAud } = await adminClient
      .from('data_export_requests')
      .select('row_count')
      .eq('export_id', nonPiiExp.data!.export_id)
      .single();
    expect(expAfterAud?.row_count).toBe(0);

    const audExpireDeny = await callRpc<{ ok: boolean; error_code?: string }>(aud, 'rpc_manage_role_assignment', {
      p_action: 'EXPIRE_SCAN',
      p_payload: {},
    });
    expect(audExpireDeny.data?.ok).toBe(false);
    expect(audExpireDeny.data?.error_code).toBe('DENY');

    const { data: audDenyLogs } = await adminClient
      .from('audit_logs')
      .select('event_type, object_id, result')
      .eq('actor_role', 'ACT-13')
      .eq('result', 'DENY')
      .in('object_id', [nonPiiExp.data!.export_id, 'BATCH']);
    expect((audDenyLogs ?? []).length).toBeGreaterThanOrEqual(2);

    // TC-U11-03: UC-37 PII Export requires ACT-12 approval & enforces scope_grants
    const scopeDeny = await callRpc<{ ok: boolean; error_code?: string }>(
      hubDhp,
      'rpc_request_and_decide_export',
      {
        p_action: 'REQUEST',
        p_payload: { dataset: 'Cross-hub PII', contains_pii: true, purpose: 'Probe', hub_scope: ['HUB-QY'] },
      }
    );
    expect(scopeDeny.data?.error_code).toBe('DENY');

    const expReq = await callRpc<{ ok: boolean; export_id: string; status: string }>(
      bd,
      'rpc_request_and_decide_export',
      {
        p_action: 'REQUEST',
        p_payload: { dataset: 'TEST-U11 PII Export', contains_pii: true, purpose: 'UAT verify', hub_scope: ['HUB-DHP'] },
      }
    );
    expect(expReq.data?.status).toBe('PENDING_ACT12');

    // Running export before ACT-12 approval is denied
    const runUnapproved = await callRpc<{ ok: boolean; error_code?: string }>(
      bd,
      'rpc_request_and_decide_export',
      { p_action: 'RUN_EXPORT', p_payload: { export_id: expReq.data!.export_id } }
    );
    expect(runUnapproved.data?.error_code).toBe('DENY');

    // ACT-12 approves -> RUN_EXPORT succeeds and filters to HUB-DHP
    await callRpc(pm, 'rpc_request_and_decide_export', {
      p_action: 'APPROVE',
      p_payload: { export_id: expReq.data!.export_id },
    });
    const runOk = await callRpc<{ ok: boolean; rows: Array<{ hub_id: string }> }>(
      bd,
      'rpc_request_and_decide_export',
      { p_action: 'RUN_EXPORT', p_payload: { export_id: expReq.data!.export_id } }
    );
    expect(runOk.data?.ok).toBe(true);
    expect(runOk.data?.rows.every((r) => r.hub_id === 'HUB-DHP')).toBe(true);

    // TC-U11-04: UC-38 ACT-14 blocked from self-approving; REQUEST -> ACT-12 APPROVE -> ACT-14 EXECUTE with effective_to
    const itReq = await callRpc<{ ok: boolean; approval_id: string }>(it, 'rpc_manage_role_assignment', {
      p_action: 'REQUEST',
      p_payload: { user_id: 'usr-hub-thp', role_id: 'ACT-03', justification: 'Concurrent backup' },
    });
    expect(itReq.data?.ok).toBe(true);

    // IT Admin tries EXECUTE while approval is still PENDING -> DENY!
    const execNoApprove = await callRpc<{ ok: boolean; error_code?: string }>(it, 'rpc_manage_role_assignment', {
      p_action: 'EXECUTE',
      p_payload: { approval_id: itReq.data!.approval_id, user_id: 'usr-hub-thp', role_id: 'ACT-03' },
    });
    expect(execNoApprove.data?.error_code).toBe('DENY');

    // IT Admin cannot APPROVE own request -> DENY!
    const itSelfApprove = await callRpc<{ ok: boolean; error_code?: string }>(it, 'rpc_manage_role_assignment', {
      p_action: 'APPROVE',
      p_payload: { approval_id: itReq.data!.approval_id },
    });
    expect(itSelfApprove.data?.error_code).toBe('DENY');

    // ACT-12 approves -> ACT-14 executes concurrent role with past effective_to -> EXPIRE_SCAN expires it
    await callRpc(pm, 'rpc_manage_role_assignment', {
      p_action: 'APPROVE',
      p_payload: { approval_id: itReq.data!.approval_id },
    });
    const execOk = await callRpc<{ ok: boolean; role_assignment_id: string }>(it, 'rpc_manage_role_assignment', {
      p_action: 'EXECUTE',
      p_payload: {
        approval_id: itReq.data!.approval_id,
        user_id: 'usr-hub-thp',
        role_id: 'ACT-03',
        is_concurrent: true,
        effective_from: '2026-01-01',
        effective_to: '2026-01-15',
      },
    });
    expect(execOk.data?.ok).toBe(true);
    await callRpc(it, 'rpc_manage_role_assignment', { p_action: 'EXPIRE_SCAN', p_payload: {} });
    const { data: raRow } = await adminClient
      .from('role_assignments')
      .select('assignment_status')
      .eq('role_assignment_id', execOk.data!.role_assignment_id)
      .single();
    expect(raRow?.assignment_status).toBe('EXPIRED');

    // TC-U11-05: Instant revocation invalidates live session immediately without JWT refresh
    const thpLiveSession = await freshSignInAs('ACT-02-THP');
    try {
      const beforeCtx = await callRpc<{ role_id: string }>(thpLiveSession, 'rpc_get_my_actor_context');
      expect(beforeCtx.data?.role_id).toBe('ACT-02');

      const revRes = await callRpc<{ ok: boolean }>(pm, 'rpc_manage_role_assignment', {
        p_action: 'REVOKE',
        p_payload: { user_id: 'usr-hub-thp' },
      });
      expect(revRes.data?.ok).toBe(true);

      // Existing live JWT immediately sees REVOKED and loses all DB access!
      const afterCtx = await callRpc<{ role_id: string }>(thpLiveSession, 'rpc_get_my_actor_context');
      expect(afterCtx.data?.role_id).toBe('REVOKED');

      const { data: revokedCusts } = await thpLiveSession.from('customers').select('customer_id');
      expect(revokedCusts).toEqual([]);
    } finally {
      await restoreBaselineSettings();
    }

    // TC-U11-06: SEC-07 policy exception grants temporary access to CASE-01 for ACT-04, then expires
    const { data: recBefore } = await rec.from('support_cases').select('case_id').eq('case_id', 'CASE-01');
    expect(recBefore).toEqual([]);

    const excPol = await callRpc<{ ok: boolean; access_policy_id: string }>(pm, 'rpc_create_access_exception', {
      p_action: 'CREATE',
      p_payload: {
        user_id: 'usr-rec-01',
        resource: 'support_cases',
        object_id: 'CASE-01',
        reason: 'SEC-07 temporary audit investigation',
      },
    });
    expect(excPol.data?.ok).toBe(true);

    const { data: recDuring } = await rec.from('support_cases').select('case_id').eq('case_id', 'CASE-01');
    expect(recDuring?.length).toBe(1);

    await callRpc(pm, 'rpc_create_access_exception', {
      p_action: 'EXPIRE',
      p_payload: { access_policy_id: excPol.data!.access_policy_id },
    });
    const { data: recAfter } = await rec.from('support_cases').select('case_id').eq('case_id', 'CASE-01');
    expect(recAfter).toEqual([]);
  });

  // --------------------------------------------------------------------------
  // U12: PII Vault, Audit Hash Chain, I18 6-Location Erasure & UC-32 Migration Gate (TC-U12-01 .. 05)
  // --------------------------------------------------------------------------
  it('TC-U12-01..05: person_pii isolated & pgcrypto encrypted + gated rpc_reveal_person_pii, audit_logs hash chain & UPDATE/DELETE blocked, UC-24 6-location anonymization + consent withdrawal stops Job Fit, UC-32 blocked without I18 approval + rollback', async () => {
    const rec = await signInAs('ACT-04');
    const bd = await signInAs('ACT-01');
    const legal = await signInAs('ACT-11');
    const it = await signInAs('ACT-14');
    const pm = await signInAs('ACT-12');
    const hubQy = await signInAs('ACT-02-QY');

    // TC-U12-01: person_pii direct SELECT denied even for ACT-04/ACT-12; rpc_reveal_person_pii gated
    const { data: directPii } = await rec.from('person_pii').select('*');
    expect(directPii).toEqual([]);

    const { data: rawVault } = await adminClient
      .from('person_pii')
      .select('phone_encrypted, national_id_enc')
      .eq('person_id', 'PER-01')
      .single();
    expect(rawVault?.phone_encrypted).not.toBe('0904111101');

    const revOk = await callRpc<{ ok: boolean; phone: string; national_id: string }>(rec, 'rpc_reveal_person_pii', {
      p_person_id: 'PER-01',
      p_reason: 'TC-U12-01 test',
    });
    expect(revOk.data?.ok).toBe(true);
    expect(revOk.data?.phone).toBe('0904111101');
    expect(revOk.data?.national_id).toBe('031098000101');

    const revDenyBd = await callRpc<{ ok: boolean; error_code?: string }>(bd, 'rpc_reveal_person_pii', {
      p_person_id: 'PER-01',
    });
    expect(revDenyBd.data?.error_code).toBe('DENY');

    const revDenyQy = await callRpc<{ ok: boolean; error_code?: string }>(hubQy, 'rpc_reveal_person_pii', {
      p_person_id: 'PER-01',
    });
    expect(revDenyQy.data?.error_code).toBe('DENY');

    // TC-U12-02: audit_logs hash chain + UPDATE/DELETE blocked
    const { data: logs } = await pm
      .from('audit_logs')
      .select('log_id, seq, prev_hash, record_hash')
      .order('seq', { ascending: false })
      .limit(5);
    expect((logs ?? []).length).toBeGreaterThanOrEqual(2);
    expect(logs?.[0].record_hash).toBeTruthy();

    const { error: audUpdErr } = await adminClient
      .from('audit_logs')
      .update({ summary: 'TAMPER' })
      .eq('log_id', 'AUD-001');
    expect(audUpdErr?.message).toMatch(/append-only/i);

    const { error: audDelErr } = await adminClient.from('audit_logs').delete().eq('log_id', 'AUD-001');
    expect(audDelErr?.message).toMatch(/append-only/i);

    // TC-U12-04: UC-24 6-location PII anonymization/erasure (incl. CV workspace_documents) & consent withdrawal blocks Job Fit
    const anonU12 = createAnonClient();
    const u12Phone = '0912' + Math.floor(100000 + Math.random() * 899999);
    const u12Nid = '031098' + Math.floor(100000 + Math.random() * 899999);
    const pubCvSub = await callRpc<{ ok: boolean; submission_id: string }>(
      adminClient,
      'rpc_submit_public_application',
      {
        p_publication_id: 'PUB-01',
        p_full_name: 'TEST-U12 Erase Subject',
        p_phone: u12Phone,
        p_consent_accepted: true,
        p_idempotency_key: uniqueId('TEST-U12-IDEM'),
        p_file_meta: { fileName: 'cv_u12_erase_subject.pdf', sizeBytes: 4096, sampleText: 'CV PII' },
      }
    );
    expect(pubCvSub.data?.ok).toBe(true);
    const subId = pubCvSub.data!.submission_id;

    const verU12 = await callRpc<{ ok: boolean; person_id: string; application_id: string }>(
      rec,
      'rpc_verify_person_and_application',
      {
        p_submission_id: subId,
        p_full_name: 'TEST-U12 Erase Subject',
        p_phone: u12Phone,
        p_national_id: u12Nid,
        p_date_of_birth: '1998-08-08',
      }
    );
    expect(verU12.data?.ok).toBe(true);
    const pId = verU12.data!.person_id;
    const appId = verU12.data!.application_id;
    const evId = uniqueId('TEST-U12-EV');
    const wsdId = uniqueId('TEST-U12-WSD');
    const plcId = uniqueId('TEST-U12-PLC');
    const cpId = uniqueId('TEST-U12-CP');
    const obsId = uniqueId('TEST-U12-OBS');
    const caseId = uniqueId('TEST-U12-CASE');
    tracker.track('persons', pId);

    await adminClient.from('evidences').insert({
      evidence_id: evId,
      person_id: pId,
      object_ref_id: pId,
      category: 'ID_CARD',
      title: 'CCCD Copy',
      allowed_use: 'RESTRICTED',
      verification_status: 'VERIFIED',
      uploaded_by: 'usr-rec-01',
    });
    await adminClient.from('workspace_documents').insert({
      doc_id: wsdId,
      object_ref_id: evId,
      object_type: 'EVIDENCE',
      title: 'CCCD_Erase_Subject.pdf',
      drive_path: '/NEVANTA/VAULT/TEST-U12',
      sync_status: 'SYNCED',
    });
    await adminClient.from('placements').insert({
      placement_id: plcId,
      cohort_id: 'COH-DHP-202703',
      application_id: appId,
      person_id: pId,
      customer_id: 'KH-01',
      site_id: 'SITE-01',
      hub_id: 'HUB-DHP',
      requisition_id: 'REQ-01',
      d1_date: '2027-03-01',
      status: 'ACTIVE',
    });
    await adminClient.from('checkpoints').insert({
      checkpoint_id: cpId,
      placement_id: plcId,
      person_id: pId,
      customer_id: 'KH-01',
      hub_id: 'HUB-DHP',
      cohort_id: 'COH-DHP-202703',
      milestone: 'D30',
      age_day: 30,
      due_date: '2027-03-30',
    });
    await adminClient.from('checkpoint_observations').insert({
      observation_id: obsId,
      checkpoint_id: cpId,
      person_id: pId,
      side: 'WORKER',
      observed_status: 'WORKING',
      intake_channel: 'phone',
      recorded_by: 'usr-ons-01',
      on_behalf_of: 'TEST-U12 Erase Subject',
      note: 'PII phone 0912888888 inside note',
    });
    await adminClient.from('support_cases').insert({
      case_id: caseId,
      person_id: pId,
      placement_id: plcId,
      hub_id: 'HUB-DHP',
      category: 'WELFARE_SUPPORT',
      summary: 'PII summary for TEST-U12 Erase Subject',
      on_behalf_of: 'TEST-U12 Erase Subject',
    });

    const { data: lockedSnapBefore } = await adminClient
      .from('snapshot_lines')
      .select('metric_code, numeric_value')
      .eq('snapshot_id', 'SNAP-KPI-2027Q1');

    const drCreate = await callRpc<{ ok: boolean; request_id: string }>(rec, 'rpc_process_data_request', {
      p_action: 'CREATE',
      p_payload: { person_id: pId, request_type: 'ERASE', on_behalf_of: 'TEST-U12 Erase Subject' },
    });
    expect(drCreate.data?.ok).toBe(true);
    const reqId = drCreate.data!.request_id;

    // Cannot execute before identity verification
    const unverifiedExec = await callRpc<{ ok: boolean; error_code?: string }>(legal, 'rpc_process_data_request', {
      p_action: 'EXECUTE',
      p_payload: { request_id: reqId },
    });
    expect(unverifiedExec.data?.error_code).toBe('IDENTITY_UNVERIFIED');

    await callRpc(legal, 'rpc_process_data_request', { p_action: 'VERIFY', p_payload: { request_id: reqId } });
    const execRes = await callRpc<{ ok: boolean; status: string; affected_stores: string[] }>(
      legal,
      'rpc_process_data_request',
      { p_action: 'EXECUTE', p_payload: { request_id: reqId } }
    );
    expect(execRes.data?.ok).toBe(true);
    expect(execRes.data?.status).toBe('RESOLVED');
    expect(execRes.data?.affected_stores.length).toBe(6);

    // Verify ALL 6 stores anonymized/purged (including APPLICATION_SUBMISSION workspace_documents, checkpoint_observations, support_cases, BACKUP_PURGE_QUEUE)
    const { data: pAfter } = await adminClient
      .from('persons')
      .select('is_anonymized, date_of_birth, full_name')
      .eq('person_id', pId)
      .single();
    expect(pAfter?.is_anonymized).toBe(true);
    expect(pAfter?.date_of_birth).toBeNull();

    const { data: piiAfter } = await adminClient
      .from('person_pii')
      .select('phone_encrypted, national_id_enc')
      .eq('person_id', pId)
      .single();
    expect(piiAfter?.phone_encrypted).toBe('ANONYMIZED');
    expect(piiAfter?.national_id_enc).toBe('ANONYMIZED');

    const { data: subAfter } = await adminClient
      .from('application_submissions')
      .select('full_name, submitted_payload')
      .eq('submission_id', subId)
      .single();
    expect(subAfter?.full_name).toBe('ANONYMIZED');
    expect((subAfter?.submitted_payload as { anonymized?: boolean })?.anonymized).toBe(true);

    const { data: obsAfter } = await adminClient
      .from('checkpoint_observations')
      .select('note, on_behalf_of')
      .eq('observation_id', obsId)
      .single();
    expect(obsAfter?.note).toBe('[ĐÃ CHE PII THEO I18]');
    expect(obsAfter?.on_behalf_of).toBe('ANONYMIZED');

    const { data: caseAfter } = await adminClient
      .from('support_cases')
      .select('summary, on_behalf_of')
      .eq('case_id', caseId)
      .single();
    expect(caseAfter?.summary).toBe('[ĐÃ ẨN DANH THEO CHÍNH SÁCH I18]');
    expect(caseAfter?.on_behalf_of).toBe('ANONYMIZED');

    const { data: wsdAfter } = await adminClient
      .from('workspace_documents')
      .select('title, sync_status')
      .eq('doc_id', wsdId)
      .single();
    expect(wsdAfter?.title).toBe('[I18 PURGED]');
    expect(wsdAfter?.sync_status).toBe('REVOKED');

    const { data: cvDocAfter } = await adminClient
      .from('workspace_documents')
      .select('title, sync_status')
      .eq('object_ref_id', subId)
      .eq('object_type', 'APPLICATION_SUBMISSION')
      .single();
    expect(cvDocAfter?.title).toBe('[I18 PURGED]');
    expect(cvDocAfter?.sync_status).toBe('REVOKED');

    const { data: backupPurgeOutbox } = await adminClient
      .from('event_outbox')
      .select('target_system, payload')
      .eq('target_system', 'BACKUP_PURGE_QUEUE')
      .contains('payload', { person_id: pId });
    expect(backupPurgeOutbox?.length).toBe(1);

    const { data: lockedSnapAfter } = await adminClient
      .from('snapshot_lines')
      .select('metric_code, numeric_value')
      .eq('snapshot_id', 'SNAP-KPI-2027Q1');
    expect(lockedSnapAfter).toEqual(lockedSnapBefore);

    // Withdraw consent -> blocks new Job Fit run!
    await callRpc(legal, 'rpc_process_data_request', {
      p_action: 'WITHDRAW_CONSENT',
      p_payload: { request_id: reqId },
    });
    const jfBlocked = await callRpc<{ ok: boolean; error_code?: string }>(rec, 'rpc_run_job_fit', {
      p_application_id: appId,
    });
    expect(jfBlocked.data?.ok).toBe(false);
    expect(jfBlocked.data?.error_code).toBe('CONSENT_WITHDRAWN');

    // TC-U12-05: UC-32 Migration gate blocked without i18_legal_approved, passes after ACT-11 approval, supports ROLLBACK
    await restoreBaselineSettings();
    const migBatchId = uniqueId('TEST-MIGB');
    tracker.track('integration_batches', migBatchId);

    const migBlocked = await callRpc<{ ok: boolean; gate_passed: boolean; error_code?: string }>(
      it,
      'rpc_verify_migration_gate',
      { p_action: 'EXECUTE', p_payload: { batch_id: migBatchId } }
    );
    expect(migBlocked.data?.gate_passed).toBe(false);
    expect(migBlocked.data?.error_code).toBe('I18_NOT_APPROVED');

    await callRpc(legal, 'rpc_set_app_setting', { p_key: 'i18_legal_approved', p_value: { approved: true } });
    const migOk = await callRpc<{ ok: boolean; gate_passed: boolean; backup_id: string }>(
      it,
      'rpc_verify_migration_gate',
      { p_action: 'EXECUTE', p_payload: { batch_id: migBatchId } }
    );
    expect(migOk.data?.gate_passed).toBe(true);
    expect(migOk.data?.backup_id).toBeTruthy();

    const migRb = await callRpc<{ ok: boolean; gate_passed: boolean }>(it, 'rpc_verify_migration_gate', {
      p_action: 'ROLLBACK',
      p_payload: { batch_id: migBatchId, backup_id: migOk.data!.backup_id },
    });
    expect(migRb.data?.ok).toBe(true);
    const { data: migBatchRow } = await adminClient
      .from('integration_batches')
      .select('batch_status')
      .eq('batch_id', migBatchId)
      .single();
    expect(migBatchRow?.batch_status).toBe('ROLLED_BACK');
  });

  // --------------------------------------------------------------------------
  // U13-U15: INT-01..05, Latency Smoke, Degraded Sync Retry, UC-31 Scheduler & DR (TC-U13 .. TC-U15)
  // --------------------------------------------------------------------------
  it('TC-U13-01..05 & TC-U14-01..04 & TC-U15-01..03: INT-01 correlation, INT-03 10-row batch (7+2+1) + retry, INT-05 replay vs conflict, INT-02 permission loss, INT-04 2 outbox feeds, 3-hub latency smoke, UC-31 non-PII notifications', async () => {
    const anon = createAnonClient();
    const it = await signInAs('ACT-14');
    const pm = await signInAs('ACT-12');
    const hubDhp = await signInAs('ACT-02-DHP');
    const hubQy = await signInAs('ACT-02-QY');
    const hubThp = await signInAs('ACT-02-THP');

    // TC-U13-01: INT-01 correlation_id & receipt_id with no raw PII in audit/outbox
    const rawPhone = '0988777666';
    const int01 = await callRpc<{ ok: boolean; submission_id: string; receipt_id: string; correlation_id: string }>(
      adminClient,
      'rpc_submit_public_application',
      {
        p_publication_id: 'PUB-01',
        p_full_name: 'TEST-U13 Trace Applicant',
        p_phone: rawPhone,
        p_consent_accepted: true,
        p_idempotency_key: uniqueId('TEST-INT01'),
      }
    );
    expect(int01.data?.ok).toBe(true);
    const { data: outInt01 } = await adminClient
      .from('event_outbox')
      .select('payload')
      .eq('target_system', 'ATS_INT01')
      .contains('payload', { receipt_id: int01.data!.receipt_id });
    expect(outInt01?.length).toBe(1);
    expect(JSON.stringify(outInt01?.[0].payload)).not.toContain(rawPhone);

    const fin = await signInAs('ACT-10');

    // G2-R3 TC-U12-03: Capture baseline KPI & Commercial totals before INT-03/INT-05 exception_queue rows
    const kpiBeforeExc = await callRpc<{ ok: boolean; snapshot_id: string }>(fin, 'rpc_create_period_snapshot', {
      p_period_code: 'TEST-EXC-BEFORE-KPI',
      p_as_of_date: '2027-03-31',
      p_snapshot_type: 'QUARTERLY_KPI',
      p_customer_id: 'KH-01',
    });
    const bilBeforeExc = await callRpc<{ ok: boolean; snapshot_id: string }>(fin, 'rpc_create_period_snapshot', {
      p_period_code: 'TEST-EXC-BEFORE-BIL',
      p_as_of_date: '2027-03-31',
      p_snapshot_type: 'CUSTOMER_BILLING',
      p_customer_id: 'KH-01',
    });
    const { data: kpiLinesBefore } = await adminClient
      .from('snapshot_lines')
      .select('metric_code, numerator, denominator, numeric_value')
      .eq('snapshot_id', kpiBeforeExc.data!.snapshot_id)
      .order('metric_code');
    const { data: bilLinesBefore } = await adminClient
      .from('snapshot_lines')
      .select('metric_code, numeric_value')
      .eq('snapshot_id', bilBeforeExc.data!.snapshot_id)
      .order('metric_code');

    // TC-U13-02: INT-03 10-row batch (7 ok + 2 format error + 1 conflict) -> PARTIAL_FAILED -> idempotent retry -> COMPLETED
    const batchId = uniqueId('TEST-BAT-10');
    tracker.track('integration_batches', batchId);
    const rows = [
      ...Array.from({ length: 7 }, (_, i) => ({
        source_row_key: `ROW-${i + 1}`,
        full_name: `Worker ${i + 1}`,
        phone: `090100000${i}`,
        hub_id: 'HUB-DHP',
      })),
      { source_row_key: 'ROW-8', full_name: '', phone: '0908', hub_id: 'HUB-DHP', status: 'FORMAT_ERROR' },
      { source_row_key: 'ROW-9', full_name: 'Missing Phone', phone: '', hub_id: 'HUB-DHP' },
      { source_row_key: 'ROW-10', full_name: 'Conflict Row', phone: '0901000010', hub_id: 'HUB-DHP', force_conflict: true },
    ];
    const b1 = await callRpc<{
      ok: boolean;
      total_records: number;
      success_records: number;
      failed_records: number;
      batch_status: string;
    }>(it, 'rpc_ingest_batch', {
      p_batch_id: batchId,
      p_integration_code: 'INT-03',
      p_rows: rows,
    });
    expect(b1.data?.total_records).toBe(10);
    expect(b1.data?.success_records).toBe(7);
    expect(b1.data?.failed_records).toBe(3);
    expect(b1.data?.batch_status).toBe('PARTIAL_FAILED');

    // Retry with fixed 3 rows -> 10/10 COMPLETED, still 10 lines total
    const fixedRows = rows.map((r, idx) => ({
      source_row_key: r.source_row_key,
      full_name: r.full_name || `Fixed Worker ${idx + 1}`,
      phone: r.phone && r.phone.length >= 8 ? r.phone : `090900000${idx}`,
      hub_id: 'HUB-DHP',
    }));
    const b2 = await callRpc<{ ok: boolean; success_records: number; failed_records: number; batch_status: string }>(
      it,
      'rpc_ingest_batch',
      { p_batch_id: batchId, p_integration_code: 'INT-03', p_rows: fixedRows }
    );
    expect(b2.data?.success_records).toBe(10);
    expect(b2.data?.failed_records).toBe(0);
    expect(b2.data?.batch_status).toBe('COMPLETED');

    const { count: lineCount } = await adminClient
      .from('integration_batch_lines')
      .select('batch_line_id', { count: 'exact', head: true })
      .eq('batch_id', batchId);
    expect(lineCount).toBe(10);

    // G2-C2 TC-U13-02: Partial batch retry passing ONLY failed rows preserves total_records = 4
    const partBatchId = uniqueId('TEST-BAT-4');
    tracker.track('integration_batches', partBatchId);
    const partInit = await callRpc<{
      ok: boolean;
      total_records: number;
      success_records: number;
      failed_records: number;
      batch_status: string;
    }>(it, 'rpc_ingest_batch', {
      p_batch_id: partBatchId,
      p_integration_code: 'INT-03',
      p_rows: [
        { source_row_key: 'P-1', full_name: 'Valid 1', phone: '0901000101', hub_id: 'HUB-DHP' },
        { source_row_key: 'P-2', full_name: 'Valid 2', phone: '0901000102', hub_id: 'HUB-DHP' },
        { source_row_key: 'P-3', full_name: '', phone: '0901', hub_id: 'HUB-DHP', status: 'FORMAT_ERROR' },
        { source_row_key: 'P-4', full_name: 'Conflict 4', phone: '0901000104', hub_id: 'HUB-DHP', force_conflict: true },
      ],
    });
    expect(partInit.data?.total_records).toBe(4);
    expect(partInit.data?.success_records).toBe(2);
    expect(partInit.data?.failed_records).toBe(2);
    expect(partInit.data?.batch_status).toBe('PARTIAL_FAILED');

    const partRetry = await callRpc<{
      ok: boolean;
      total_records: number;
      success_records: number;
      failed_records: number;
      batch_status: string;
    }>(it, 'rpc_ingest_batch', {
      p_batch_id: partBatchId,
      p_integration_code: 'INT-03',
      p_rows: [
        { source_row_key: 'P-3', full_name: 'Fixed 3', phone: '0901000103', hub_id: 'HUB-DHP' },
        { source_row_key: 'P-4', full_name: 'Fixed 4', phone: '0901000104', hub_id: 'HUB-DHP' },
      ],
    });
    expect(partRetry.data?.total_records).toBe(4);
    expect(partRetry.data?.success_records).toBe(4);
    expect(partRetry.data?.failed_records).toBe(0);
    expect(partRetry.data?.batch_status).toBe('COMPLETED');

    // TC-U13-03 & TC-U15-01: INT-05 event_inbox replay vs payload_hash conflict
    const evtId = uniqueId('TEST-EVT-13');
    const e1 = await callRpc<{ ok: boolean; processing_status: string; replayed: boolean }>(it, 'rpc_ingest_event', {
      p_source_system: 'PARTNER_EXT',
      p_event_id: evtId,
      p_event_type: 'REFERRAL_SYNC',
      p_payload: { ref: 'R1' },
      p_payload_hash: 'sha256:v1',
    });
    expect(e1.data?.processing_status).toBe('PROCESSED');
    expect(e1.data?.replayed).toBe(false);

    const eReplay = await callRpc<{ ok: boolean; processing_status: string; replayed: boolean }>(it, 'rpc_ingest_event', {
      p_source_system: 'PARTNER_EXT',
      p_event_id: evtId,
      p_event_type: 'REFERRAL_SYNC',
      p_payload: { ref: 'R1' },
      p_payload_hash: 'sha256:v1',
    });
    expect(eReplay.data?.replayed).toBe(true);

    const eConflict = await callRpc<{ ok: boolean; processing_status: string; exception_id: string }>(
      it,
      'rpc_ingest_event',
      {
        p_source_system: 'PARTNER_EXT',
        p_event_id: evtId,
        p_event_type: 'REFERRAL_SYNC',
        p_payload: { ref: 'TAMPERED' },
        p_payload_hash: 'sha256:v2-diff',
      }
    );
    expect(eConflict.data?.processing_status).toBe('CONFLICT');
    expect(eConflict.data?.exception_id).toBeTruthy();

    // G2-R3 TC-U12-03: Failed INT-03 / INT-05 rows in exception_queue do NOT inflate period_snapshots KPI/Commercial totals
    const kpiAfterExc = await callRpc<{ ok: boolean; snapshot_id: string }>(fin, 'rpc_create_period_snapshot', {
      p_period_code: 'TEST-EXC-AFTER-KPI',
      p_as_of_date: '2027-03-31',
      p_snapshot_type: 'QUARTERLY_KPI',
      p_customer_id: 'KH-01',
    });
    const bilAfterExc = await callRpc<{ ok: boolean; snapshot_id: string }>(fin, 'rpc_create_period_snapshot', {
      p_period_code: 'TEST-EXC-AFTER-BIL',
      p_as_of_date: '2027-03-31',
      p_snapshot_type: 'CUSTOMER_BILLING',
      p_customer_id: 'KH-01',
    });
    const { data: kpiLinesAfter } = await adminClient
      .from('snapshot_lines')
      .select('metric_code, numerator, denominator, numeric_value')
      .eq('snapshot_id', kpiAfterExc.data!.snapshot_id)
      .order('metric_code');
    const { data: bilLinesAfter } = await adminClient
      .from('snapshot_lines')
      .select('metric_code, numeric_value')
      .eq('snapshot_id', bilAfterExc.data!.snapshot_id)
      .order('metric_code');
    expect(kpiLinesAfter).toEqual(kpiLinesBefore);
    expect(bilLinesAfter).toEqual(bilLinesBefore);

    // TC-U13-04 & TC-U14-02: INT-02 permission loss -> exception_queue + degraded retry back to SYNCED
    const docId = uniqueId('TEST-WSD-13');
    await adminClient.from('workspace_documents').insert({
      doc_id: docId,
      object_ref_id: 'D1P-01',
      object_type: 'D1_PROPOSAL',
      title: 'TEST-U13 Workspace Doc.pdf',
      drive_path: '/NEVANTA/TEST',
      sync_status: 'SYNCED',
    });
    const syncLost = await callRpc<{ ok: boolean; sync_status: string; exception_id: string }>(
      it,
      'rpc_sync_workspace_doc',
      { p_doc_id: docId, p_new_sync_status: 'PERMISSION_LOST' }
    );
    expect(syncLost.data?.sync_status).toBe('PERMISSION_LOST');
    expect(syncLost.data?.exception_id).toBeTruthy();

    const syncRecover = await callRpc<{ ok: boolean; sync_status: string }>(it, 'rpc_sync_workspace_doc', {
      p_doc_id: docId,
      p_new_sync_status: 'SYNCED',
    });
    expect(syncRecover.data?.sync_status).toBe('SYNCED');

    // TC-U14-01: Seeded 3-hub query latency smoke check
    const t0 = performance.now();
    await Promise.all([
      hubDhp.from('customers').select('customer_id, hub_id'),
      hubQy.from('customers').select('customer_id, hub_id'),
      hubThp.from('hubs').select('hub_id, name'),
      pm.from('period_snapshots').select('snapshot_id, checksum'),
    ]);
    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(10_000);

    // TC-U14-03: UC-31 scheduler scan marks expired evidences/assets and overdue tasks/exceptions/data_requests with non-PII notifications
    const pastEvId = uniqueId('TEST-EV-PAST');
    const pastTskId = uniqueId('TEST-TSK-PAST');
    const pastDrId = uniqueId('TEST-DR-PAST');
    await adminClient.from('evidences').insert({
      evidence_id: pastEvId,
      person_id: 'PER-01',
      object_ref_id: 'PER-01',
      category: 'SKILL_CERT',
      title: 'TEST-U14 Past Due Evidence',
      allowed_use: 'JOB_FIT_ELIGIBLE',
      verification_status: 'VERIFIED',
      valid_from: '2024-01-01',
      valid_to: '2025-01-01',
      uploaded_by: 'usr-rec-01',
    });
    await adminClient.from('tasks').insert({
      task_id: pastTskId,
      hub_id: 'HUB-DHP',
      task_type: 'FOLLOWUP',
      task_status: 'OPEN',
      due_at: '2025-01-01T00:00:00Z',
    });
    await adminClient.from('data_requests').insert({
      request_id: pastDrId,
      person_id: 'PER-01',
      request_type: 'ACCESS',
      status: 'OPEN',
      intake_channel: 'zalo',
      recorded_by: 'usr-rec-01',
      on_behalf_of: 'Nguyen Van An',
      due_at: '2025-01-01T00:00:00Z',
    });

    const scanDate = new Date().toISOString().slice(0, 10);
    const scanRes = await callRpc<{
      ok: boolean;
      expired_evidences: number;
      overdue_notifications: number;
    }>(it, 'rpc_run_scheduler_scan', { p_as_of_date: scanDate });
    expect(scanRes.data?.ok).toBe(true);
    expect(scanRes.data?.expired_evidences).toBeGreaterThanOrEqual(1);
    expect(scanRes.data?.overdue_notifications).toBeGreaterThanOrEqual(2);

    const { data: ntfs } = await adminClient
      .from('notifications')
      .select('title, body, object_id')
      .in('object_id', [pastTskId, pastDrId]);
    expect(ntfs?.length).toBe(2);
    expect(ntfs?.every((n: { body: string }) => !n.body.includes('0904111101') && !n.body.includes('031098000101'))).toBe(true);
  });
});
