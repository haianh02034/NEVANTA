import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  adminClient,
  callRpc,
  createAnonClient,
  FixtureTracker,
  restoreBaselineSettings,
  signInAs,
  uniqueId,
} from './setup';

const WAVE1_32_TABLES = [
  'contract_policies',
  'contract_appendices',
  'fee_rules',
  'charges',
  'charge_documents',
  'charge_adjustments',
  'cost_records',
  'cost_allocation_rules',
  'cost_allocations',
  'period_snapshots',
  'snapshot_lines',
  'snapshot_adjustments',
  'partner_terms',
  'source_attributions',
  'source_disputes',
  'dispute_claims',
  'attribution_decisions',
  'support_cases',
  'case_events',
  'evidences',
  'evidence_links',
  'customer_contacts',
  'application_submissions',
  'consents',
  'data_requests',
  'retention_policies',
  'data_export_requests',
  'approvals',
  'approval_steps',
  'workspace_documents',
  'event_inbox',
  'event_outbox',
] as const;

describe('U17: Wave 1 Strict Role x Hub RLS Read Matrix (32 Sensitive Tables & SEC-07)', () => {
  const tracker = new FixtureTracker();

  let testPolicyDhpId = '';
  let testAppendixDhpId = '';
  let testAppendixQyId = '';
  let testFeeRuleDhpId = '';
  let testChargeCustId = '';
  let testChargePartnerId = '';
  let testChargeDocCustId = '';
  let testChargeDocPartnerId = '';
  let testChargeAdjCustId = '';
  let testCostDhpId = '';
  let testCostRuleDhpId = '';
  let testCostAllocDhpId = '';
  let testSnapBilId = '';
  let testSnapKpiId = '';
  let testSnapLineBilId = '';
  let testSnapLineKpiId = '';
  let testSnapAdjBilId = '';
  let testAttrId = '';
  let testClaimId = '';
  let testAttrDecId = '';
  let testSupportCase2Id = '';
  let testCaseEvent1Id = '';
  let testContactDhpId = '';
  let testSubDhpId = '';
  let testConsentSubId = '';
  let testDataReqDhpId = '';
  let testRetPolicyId = '';
  let testExportDhpId = '';
  let testEvSupportId = '';
  let testEvSupport2Id = '';
  let testEvUnknownId = '';
  let testEvLinkSupportId = '';
  let testWsdCvId = '';
  let testWsdSupportId = '';
  let testWsdUnknownId = '';
  let testApprovalFinId = '';
  let testApprovalStepFinId = '';
  let testInboxDhpId = '';
  let testOutboxFinId = '';
  let testOutboxKpiId = '';

  async function mustInsert(table: string, payload: Record<string, unknown> | Record<string, unknown>[]) {
    const { error } = await adminClient.from(table).insert(payload);
    if (error) {
      throw new Error(`Fixture insert failed on ${table}: ${error.code} ${error.message} (${error.details ?? ''})`);
    }
  }

  beforeAll(async () => {
    await restoreBaselineSettings();

    // Ensure all 32 Wave-1 tables have non-empty data before any "blocked = 0 rows" check runs
    testPolicyDhpId = uniqueId('TEST-W1-POL');
    tracker.track('contract_policies', testPolicyDhpId);
    await mustInsert('contract_policies', {
      policy_id: testPolicyDhpId,
      customer_id: 'KH-01',
      service_line: 'RPO_PRODUCTION',
      start_fee_vnd: 2000000,
      bonus_d30_vnd: 1000000,
      warranty_days: 15,
      effective_from: '2028-01-01',
      effective_to: '2028-12-31',
      approved_by: 'usr-pm-01',
      status: 'ACTIVE',
    });

    testAppendixDhpId = uniqueId('TEST-W1-APP-DHP');
    testAppendixQyId = uniqueId('TEST-W1-APP-QY');
    tracker.track('contract_appendices', testAppendixDhpId);
    tracker.track('contract_appendices', testAppendixQyId);
    await mustInsert('contract_appendices', [
      {
        appendix_id: testAppendixDhpId,
        customer_id: 'KH-01',
        code: testAppendixDhpId,
        service_line: 'RPO_PRODUCTION',
        fee_model: 'START_PLUS_D30',
        start_fee: 2000000,
        bonus_d30_fee: 1000000,
        warranty_days: 15,
        effective_from: '2028-01-01',
        effective_to: '2028-12-31',
        status: 'ACTIVE',
      },
      {
        appendix_id: testAppendixQyId,
        customer_id: 'KH-02',
        code: testAppendixQyId,
        service_line: 'RPO_PRODUCTION',
        fee_model: 'START_PLUS_D30',
        start_fee: 2200000,
        bonus_d30_fee: 1100000,
        warranty_days: 15,
        effective_from: '2028-01-01',
        effective_to: '2028-12-31',
        status: 'ACTIVE',
      },
    ]);

    testFeeRuleDhpId = uniqueId('TEST-W1-FR');
    tracker.track('fee_rules', testFeeRuleDhpId);
    await mustInsert('fee_rules', {
      fee_rule_id: testFeeRuleDhpId,
      appendix_id: testAppendixDhpId,
      fee_type: 'PLACEMENT_START',
      trigger_milestone: 'START',
      eligible_metric: 'START',
      fee_value: 2000000,
      calculation_basis: 'PER_HEAD',
      stacking_mode: 'ADDITIVE',
      warranty_days: 15,
      effective_from: '2029-01-01T00:00:00Z',
      effective_to: '2029-06-01T00:00:00Z',
      status: 'ACTIVE',
    });

    testChargeCustId = uniqueId('TEST-W1-CHG-CUST');
    testChargePartnerId = uniqueId('TEST-W1-CHG-PTN');
    tracker.track('charges', testChargeCustId);
    tracker.track('charges', testChargePartnerId);
    await mustInsert('charges', [
      {
        charge_id: testChargeCustId,
        direction: 'RECEIVABLE_CUSTOMER',
        object_type: 'PLACEMENT',
        object_ref_id: uniqueId('PLC-REF-C'),
        fee_type: 'START_FEE',
        milestone: 'D1',
        entitlement_key: uniqueId('ENT-W1-C'),
        counterparty_id: 'KH-01',
        counterparty_name: 'VinaTech ĐHP',
        customer_id: 'KH-01',
        hub_id: 'HUB-DHP',
        amount: 2000000,
        charge_status: 'DRAFT',
        created_by: 'usr-bd-01',
      },
      {
        charge_id: testChargePartnerId,
        direction: 'PAYABLE_PARTNER',
        object_type: 'REFERRAL',
        object_ref_id: uniqueId('REF-REF-P'),
        fee_type: 'PARTNER_SOURCE_FEE',
        milestone: 'D1',
        entitlement_key: uniqueId('ENT-W1-P'),
        counterparty_id: 'DT-A',
        counterparty_name: 'Minh Phát HR',
        partner_id: 'DT-A',
        hub_id: 'HUB-DHP',
        amount: 500000,
        charge_status: 'ON_HOLD',
        created_by: 'usr-vms-01',
      },
    ]);

    testChargeDocCustId = uniqueId('TEST-W1-CDOC-C');
    testChargeDocPartnerId = uniqueId('TEST-W1-CDOC-P');
    tracker.track('charge_documents', testChargeDocCustId);
    tracker.track('charge_documents', testChargeDocPartnerId);
    await mustInsert('charge_documents', [
      {
        document_id: testChargeDocCustId,
        charge_id: testChargeCustId,
        document_type: 'INVOICE',
        document_number: 'INV-W1-001',
        document_amount: 2000000,
        document_status: 'ISSUED',
      },
      {
        document_id: testChargeDocPartnerId,
        charge_id: testChargePartnerId,
        document_type: 'PAYMENT_ORDER',
        document_number: 'PO-W1-001',
        document_amount: 500000,
        document_status: 'DRAFT',
      },
    ]);

    testChargeAdjCustId = uniqueId('TEST-W1-CADJ');
    tracker.track('charge_adjustments', testChargeAdjCustId);
    await mustInsert('charge_adjustments', {
      adjustment_id: testChargeAdjCustId,
      charge_id: testChargeCustId,
      adjustment_type: 'CREDIT_NOTE',
      adjustment_amount: -200000,
      reason: 'TEST-W1 Điều chỉnh phí',
      status: 'APPROVED',
    });

    testCostRuleDhpId = uniqueId('TEST-W1-CRULE');
    await mustInsert('cost_allocation_rules', {
      cost_rule_id: testCostRuleDhpId,
      customer_id: 'KH-01',
      hub_id: 'HUB-DHP',
      allocation_method: 'EQUAL_PER_PLACEMENT',
      allocation_formula: 'amount / active_placements',
      rule_version: 1,
      status: 'ACTIVE',
      effective_from: '2027-01-01',
    });

    testCostDhpId = uniqueId('TEST-W1-COST');
    tracker.track('cost_records', testCostDhpId);
    await mustInsert('cost_records', {
      cost_id: testCostDhpId,
      hub_id: 'HUB-DHP',
      customer_id: 'KH-01',
      category: 'ONSITE_OPS',
      amount: 1500000,
      description: 'Chi phí vận hành test Wave 1',
      incurred_date: '2027-03-01',
      approved_by: 'usr-ops-huu',
      borne_by: 'NEVANTA',
      period_code: '2027-Q1',
      cost_rule_id: testCostRuleDhpId,
    });

    testCostAllocDhpId = uniqueId('TEST-W1-CALLOC');
    tracker.track('cost_allocations', testCostAllocDhpId);
    await mustInsert('cost_allocations', {
      cost_allocation_id: testCostAllocDhpId,
      cost_id: testCostDhpId,
      cost_rule_id: testCostRuleDhpId,
      customer_id: 'KH-01',
      hub_id: 'HUB-DHP',
      allocated_amount: 500000,
      denominator_type: 'START',
      denominator_value: 3,
      period_code: '2027-Q1',
    });

    testSnapBilId = uniqueId('TEST-W1-SNAP-BIL');
    testSnapKpiId = uniqueId('TEST-W1-SNAP-KPI');
    testSnapLineBilId = uniqueId('TEST-W1-SL-BIL');
    testSnapLineKpiId = uniqueId('TEST-W1-SL-KPI');
    testSnapAdjBilId = uniqueId('TEST-W1-SADJ-BIL');
    await mustInsert('period_snapshots', [
      {
        snapshot_id: testSnapBilId,
        snapshot_type: 'CUSTOMER_BILLING',
        period_code: 'TEST-W1-BIL',
        as_of_date: '2027-03-31',
        status: 'DRAFT',
        customer_id: 'KH-01',
        requested_by: 'usr-fin-01',
        checksum: 'sha256:w1-bil',
      },
      {
        snapshot_id: testSnapKpiId,
        snapshot_type: 'QUARTERLY_KPI',
        period_code: 'TEST-W1-KPI',
        as_of_date: '2027-03-31',
        status: 'DRAFT',
        customer_id: 'KH-01',
        requested_by: 'usr-spd-01',
        checksum: 'sha256:w1-kpi',
      },
    ]);
    await mustInsert('snapshot_lines', [
      {
        line_id: testSnapLineBilId,
        snapshot_id: testSnapBilId,
        dimension: 'HUB',
        metric_code: 'REVENUE_VND',
        value_label: '2.000.000 đ',
        source_ids: ['PLC-01'],
        numeric_value: 2000000,
        hub_id: 'HUB-DHP',
      },
      {
        line_id: testSnapLineKpiId,
        snapshot_id: testSnapKpiId,
        dimension: 'HUB',
        metric_code: 'K03A_D30',
        value_label: '85%',
        source_ids: ['PLC-01'],
        numeric_value: 85,
        hub_id: 'HUB-DHP',
      },
    ]);
    await mustInsert('snapshot_adjustments', {
      snapshot_adjustment_id: testSnapAdjBilId,
      snapshot_id: testSnapBilId,
      snapshot_line_id: testSnapLineBilId,
      adjustment_amount: 100000,
      adjustment_reason: 'TEST-W1 Điều chỉnh sau chốt',
    });

    testAttrId = uniqueId('TEST-W1-ATTR');
    await mustInsert('source_attributions', {
      attribution_id: testAttrId,
      referral_id: 'REF-01',
      person_id: 'PER-03',
      partner_id: 'DT-A',
      attribution_status: 'DISPUTED',
    });

    testClaimId = uniqueId('TEST-W1-CLM');
    await mustInsert('dispute_claims', {
      claim_id: testClaimId,
      dispute_id: 'DSP-01',
      attribution_id: testAttrId,
      referral_id: 'REF-01',
      partner_id: 'DT-A',
      claim_status: 'SUBMITTED',
    });

    testAttrDecId = uniqueId('TEST-W1-ADEC');
    tracker.track('attribution_decisions', testAttrDecId);
    await mustInsert('attribution_decisions', {
      decision_id: testAttrDecId,
      dispute_id: 'DSP-01',
      winning_attribution_id: testAttrId,
      winner_partner_id: 'DT-A',
      decided_by: 'usr-ops-huu',
      decision: 'ASSIGNED_PARTNER',
      reason: 'TEST-W1 Quyết định quy nguồn',
    });

    testSupportCase2Id = uniqueId('TEST-W1-CASE2');
    tracker.track('support_cases', testSupportCase2Id);
    await mustInsert('support_cases', {
      case_id: testSupportCase2Id,
      code: testSupportCase2Id,
      person_id: 'PER-01',
      hub_id: 'HUB-DHP',
      category: 'WELFARE_SUPPORT',
      priority: 'HIGH',
      severity: 'HIGH',
      status: 'OPEN',
      summary: 'TEST-W1 Vụ việc hỗ trợ thứ 2 (không cấp ngoại lệ SEC-07)',
      recorded_by: 'usr-ons-01',
    });

    testCaseEvent1Id = uniqueId('TEST-W1-CEVT');
    tracker.track('case_events', testCaseEvent1Id);
    await mustInsert('case_events', {
      case_event_id: testCaseEvent1Id,
      case_id: 'CASE-01',
      actor_id: 'usr-ons-01',
      event_type: 'COMMENT',
      old_status: 'OPEN',
      new_status: 'OPEN',
      event_note: 'TEST-W1 Ghi chú vụ việc CASE-01',
    });

    testContactDhpId = uniqueId('TEST-W1-CTC');
    tracker.track('customer_contacts', testContactDhpId);
    await mustInsert('customer_contacts', {
      contact_id: testContactDhpId,
      customer_id: 'KH-01',
      full_name: 'Liên hệ Nhà máy W1',
      role_title: 'HR Manager',
      phone_masked: '0901***999',
      email: 'hr-w1@vinatech.example',
    });

    testConsentSubId = uniqueId('TEST-W1-CNS');
    testSubDhpId = uniqueId('TEST-W1-SUB');
    tracker.track('application_submissions', testSubDhpId);
    tracker.track('consents', testConsentSubId);
    await mustInsert('consents', {
      consent_id: testConsentSubId,
      person_id: null,
      consent_type: 'RECRUITMENT_PROCESSING',
      notice_version: 'I18-v1.0',
      purpose: 'RECRUITMENT',
      consent_status: 'GRANTED',
    });
    await mustInsert('application_submissions', {
      submission_id: testSubDhpId,
      person_id: null,
      requisition_id: 'REQ-01',
      jd_version_id: 'JDV-01-V1',
      source_channel: 'WEB_DIRECT',
      consent_accepted: true,
      consent_version: 'I18-v1.0',
      consent_id: testConsentSubId,
      receipt_id: uniqueId('NVT-20270401'),
      full_name: 'TEST-W1 Ứng viên',
      phone_masked: '0912***345',
      status: 'RECEIVED',
      submitted_payload: { full_name: 'TEST-W1 Ứng viên', phone_masked: '0912***345' },
    });

    testDataReqDhpId = uniqueId('TEST-W1-DREQ');
    tracker.track('data_requests', testDataReqDhpId);
    await mustInsert('data_requests', {
      request_id: testDataReqDhpId,
      person_id: 'PER-01',
      request_type: 'ACCESS',
      status: 'OPEN',
      intake_channel: 'email',
      recorded_by: 'usr-ons-01',
      on_behalf_of: 'PER-01',
      due_at: '2027-05-01T00:00:00Z',
    });

    testRetPolicyId = uniqueId('TEST-W1-RETPOL');
    await mustInsert('retention_policies', {
      retention_policy_id: testRetPolicyId,
      data_category: 'TEST_CANDIDATE_CV',
      target_table: 'workspace_documents',
      target_scope: 'ALL',
      retention_days: 365,
      disposal_method: 'DELETE',
      policy_status: 'ACTIVE',
    });

    testExportDhpId = uniqueId('TEST-W1-EXP');
    await mustInsert('data_export_requests', {
      export_id: testExportDhpId,
      requested_by: 'usr-bd-01',
      requested_role: 'ACT-01',
      dataset: 'CHARGES_REPORT',
      contains_pii: false,
      status: 'PENDING',
      purpose: 'Đối soát phí HUB-DHP',
      hub_scope: ['HUB-DHP'],
    });

    testEvSupportId = uniqueId('TEST-W1-EV-SUP1');
    testEvSupport2Id = uniqueId('TEST-W1-EV-SUP2');
    testEvUnknownId = uniqueId('TEST-W1-EV-UNK');
    tracker.track('evidences', testEvSupportId);
    tracker.track('evidences', testEvSupport2Id);
    tracker.track('evidences', testEvUnknownId);
    await mustInsert('evidences', [
      {
        evidence_id: testEvSupportId,
        person_id: 'PER-01',
        object_ref_id: 'CASE-01',
        category: 'SUPPORT_COMPLAINT',
        title: 'TEST-W1 Biên bản hỗ trợ CASE-01',
        allowed_use: 'SUPPORT_ONLY',
        classification: 'CONFIDENTIAL',
        verification_status: 'VERIFIED',
        uploaded_by: 'usr-ons-01',
      },
      {
        evidence_id: testEvSupport2Id,
        person_id: 'PER-01',
        object_ref_id: testSupportCase2Id,
        category: 'SUPPORT_COMPLAINT',
        title: 'TEST-W1 Biên bản hỗ trợ CASE-02',
        allowed_use: 'SUPPORT_ONLY',
        classification: 'CONFIDENTIAL',
        verification_status: 'VERIFIED',
        uploaded_by: 'usr-ons-01',
      },
      {
        evidence_id: testEvUnknownId,
        person_id: 'PER-01',
        object_ref_id: 'PER-01',
        category: 'OTHER',
        title: 'TEST-W1 Fail-closed unclassified OTHER evidence',
        allowed_use: 'UNCLASSIFIED',
        classification: 'INTERNAL',
        verification_status: 'VERIFIED',
        uploaded_by: 'usr-ops-huu',
      },
    ]);

    testEvLinkSupportId = uniqueId('TEST-W1-EVL');
    await mustInsert('evidence_links', {
      evidence_link_id: testEvLinkSupportId,
      evidence_id: testEvSupportId,
      object_type: 'SUPPORT_CASE',
      object_id: 'CASE-01',
      role: 'SUPPORTING',
    });

    testWsdCvId = uniqueId('TEST-W1-WSD-CV');
    testWsdSupportId = uniqueId('TEST-W1-WSD-SUP');
    testWsdUnknownId = uniqueId('TEST-W1-WSD-UNK');
    tracker.track('workspace_documents', testWsdCvId);
    tracker.track('workspace_documents', testWsdSupportId);
    tracker.track('workspace_documents', testWsdUnknownId);
    await mustInsert('workspace_documents', [
      {
        doc_id: testWsdCvId,
        object_type: 'APPLICATION_SUBMISSION',
        object_ref_id: testSubDhpId,
        title: 'test-w1-cv.pdf',
        drive_path: `/NEVANTA/VAULT/SUBMISSIONS/${testSubDhpId}/test-w1-cv.pdf`,
        classification: 'RESTRICTED',
        sync_status: 'SYNCED',
      },
      {
        doc_id: testWsdSupportId,
        object_type: 'SUPPORT_CASE',
        object_ref_id: 'CASE-01',
        title: 'test-w1-support-case01.pdf',
        drive_path: '/NEVANTA/SUPPORT/CASE-01/doc.pdf',
        classification: 'CONFIDENTIAL',
        sync_status: 'SYNCED',
      },
      {
        doc_id: testWsdUnknownId,
        object_type: 'UNKNOWN_OBJECT_TYPE',
        object_ref_id: 'REQ-01',
        title: 'unknown.pdf',
        drive_path: '/NEVANTA/UNKNOWN/unknown.pdf',
        classification: 'INTERNAL',
        sync_status: 'SYNCED',
      },
    ]);

    testApprovalFinId = uniqueId('TEST-W1-APR-FIN');
    testApprovalStepFinId = uniqueId('TEST-W1-APRS-FIN');
    await mustInsert('approvals', {
      approval_id: testApprovalFinId,
      object_type: 'FEE_RULE',
      object_id: testFeeRuleDhpId,
      requested_by: 'usr-bd-01',
      approval_status: 'APPROVED',
      approval_purpose: 'TEST-W1 Duyệt quy tắc phí',
    });
    await mustInsert('approval_steps', {
      approval_step_id: testApprovalStepFinId,
      approval_id: testApprovalFinId,
      step_order: 1,
      approver_id: 'usr-pm-01',
      decision: 'APPROVED',
      decision_reason: 'OK',
    });

    testInboxDhpId = uniqueId('TEST-W1-INB');
    await mustInsert('event_inbox', {
      inbox_id: testInboxDhpId,
      event_id: uniqueId('EVIN'),
      event_type: 'WORKSPACE_WEBHOOK',
      source_system: 'GOOGLE_WORKSPACE',
      payload: { hub_id: 'HUB-DHP', doc_id: 'WSD-01' },
      payload_hash: 'sha256:w1-inb',
      processing_status: 'PROCESSED',
    });

    testOutboxFinId = uniqueId('TEST-W1-OUT-FIN');
    testOutboxKpiId = uniqueId('TEST-W1-OUT-KPI');
    tracker.track('event_outbox', testOutboxFinId);
    tracker.track('event_outbox', testOutboxKpiId);
    await mustInsert('event_outbox', [
      {
        outbox_id: testOutboxFinId,
        event_id: uniqueId('EVT-FIN'),
        target_system: 'FINANCE_ERP_INT04',
        event_type: 'SNAPSHOT_COMMERCIAL_LOCKED',
        schema_version: 1,
        payload: { snapshot_id: testSnapBilId, revenue_vnd: 2000000 },
        payload_hash: 'sha256:fin',
        publish_status: 'PUBLISHED',
      },
      {
        outbox_id: testOutboxKpiId,
        event_id: uniqueId('EVT-KPI'),
        target_system: 'BI_KPI_INT04',
        event_type: 'SNAPSHOT_KPI_LOCKED',
        schema_version: 1,
        payload: { snapshot_id: testSnapKpiId, k03a_rate: 85 },
        payload_hash: 'sha256:kpi',
        publish_status: 'PUBLISHED',
      },
    ]);
  });

  afterAll(async () => {
    await adminClient.from('event_inbox').delete().eq('inbox_id', testInboxDhpId);
    await adminClient.from('evidence_links').delete().eq('evidence_link_id', testEvLinkSupportId);
    await adminClient.from('data_export_requests').delete().eq('export_id', testExportDhpId);
    await adminClient.from('retention_policies').delete().eq('retention_policy_id', testRetPolicyId);
    await adminClient.from('dispute_claims').delete().eq('claim_id', testClaimId);
    await adminClient.from('attribution_decisions').delete().eq('decision_id', testAttrDecId);
    await adminClient.from('source_attributions').delete().eq('attribution_id', testAttrId);
    await adminClient.from('approval_steps').delete().eq('approval_step_id', testApprovalStepFinId);
    await adminClient.from('approvals').delete().eq('approval_id', testApprovalFinId);
    await adminClient.from('snapshot_adjustments').delete().eq('snapshot_adjustment_id', testSnapAdjBilId);
    await adminClient.from('snapshot_lines').delete().in('snapshot_id', [testSnapBilId, testSnapKpiId]);
    await adminClient.from('period_snapshots').delete().in('snapshot_id', [testSnapBilId, testSnapKpiId]);
    await adminClient.from('cost_allocations').delete().eq('cost_allocation_id', testCostAllocDhpId);
    await tracker.cleanup();
    await adminClient.from('cost_allocation_rules').delete().eq('cost_rule_id', testCostRuleDhpId);
  });

  it('0. Pre-condition & Blanket Deny Proof: ALL 32 Wave-1 tables are non-empty, readable by ACT-12/ACT-13, and return 0 rows to ANON & ACT-09 (Web Editor)', async () => {
    const anon = createAnonClient();
    const gmd = await signInAs('ACT-09');
    const pm = await signInAs('ACT-12');
    const aud = await signInAs('ACT-13');

    for (const table of WAVE1_32_TABLES) {
      // 1) Prove table actually has data via service_role (eliminates empty-table false positives)
      const { count: adminCount, error: adminErr } = await adminClient
        .from(table)
        .select('*', { count: 'exact', head: true });
      expect(adminErr, `adminClient count error on ${table}`).toBeNull();
      expect(adminCount ?? 0, `Table ${table} must NOT be empty before testing blocked reads`).toBeGreaterThan(0);

      // 2) Prove authorized global governance roles (ACT-12 & ACT-13) read >= 1 row without recursion error
      for (const [label, client] of [
        ['ACT-12', pm],
        ['ACT-13', aud],
      ] as const) {
        const { data: okRows, error: okErr } = await client.from(table).select('*').limit(5);
        expect(okErr, `${label} error on ${table}`).toBeNull();
        expect((okRows ?? []).length, `${label} should see >= 1 row on ${table}`).toBeGreaterThan(0);
      }

      // 3) Prove ANON and ACT-09 (Web Editor) are blocked (0 rows) across ALL 32 sensitive tables
      for (const [label, client] of [
        ['ANON', anon],
        ['ACT-09', gmd],
      ] as const) {
        const { data: blockedRows, error: blockedErr } = await client.from(table).select('*').limit(5);
        expect(blockedErr, `${label} unexpected SQL error on ${table}`).toBeNull();
        expect(blockedRows ?? [], `${label} must see 0 rows on non-empty table ${table}`).toEqual([]);
      }
    }
  });

  it('1. Commercial, Contracts, Charges, Costs & Snapshots: role + row-direction + snapshot-type + hub isolation', async () => {
    const bd = await signInAs('ACT-01');
    const hubDhp = await signInAs('ACT-02-DHP');
    const rec = await signInAs('ACT-04');
    const ons = await signInAs('ACT-05');
    const vms = await signInAs('ACT-06');
    const fin = await signInAs('ACT-10');
    const leg = await signInAs('ACT-11');
    const aud = await signInAs('ACT-13');
    const it = await signInAs('ACT-14');
    const spd = await signInAs('ACT-17');

    // Allowed reads on contracts & fee_rules: BD, Finance, Legal, Auditor
    for (const client of [bd, fin, leg, aud]) {
      const { data: pols, error: polErr } = await client
        .from('contract_policies')
        .select('policy_id')
        .eq('policy_id', testPolicyDhpId);
      expect(polErr).toBeNull();
      expect(pols?.length).toBe(1);

      const { data: frs, error: frErr } = await client
        .from('fee_rules')
        .select('fee_rule_id')
        .eq('fee_rule_id', testFeeRuleDhpId);
      expect(frErr).toBeNull();
      expect(frs?.length).toBe(1);
    }

    // Blocked reads on contracts, fee_rules, costs, cost_allocation_rules & cost_allocations
    for (const client of [hubDhp, rec, ons, vms, it, spd]) {
      const { data: apps } = await client
        .from('contract_appendices')
        .select('appendix_id')
        .in('appendix_id', [testAppendixDhpId, testAppendixQyId]);
      expect(apps ?? []).toEqual([]);

      const { data: frs } = await client.from('fee_rules').select('fee_rule_id').eq('fee_rule_id', testFeeRuleDhpId);
      expect(frs ?? []).toEqual([]);

      const { data: costs } = await client.from('cost_records').select('cost_id').eq('cost_id', testCostDhpId);
      expect(costs ?? []).toEqual([]);

      const { data: cRules } = await client
        .from('cost_allocation_rules')
        .select('cost_rule_id')
        .eq('cost_rule_id', testCostRuleDhpId);
      expect(cRules ?? []).toEqual([]);

      const { data: cAllocs } = await client
        .from('cost_allocations')
        .select('cost_allocation_id')
        .eq('cost_allocation_id', testCostAllocDhpId);
      expect(cAllocs ?? []).toEqual([]);
    }

    // Charges row-direction segmentation:
    const { data: finCharges } = await fin
      .from('charges')
      .select('charge_id')
      .in('charge_id', [testChargeCustId, testChargePartnerId]);
    expect(finCharges?.length).toBe(2);

    // VMS (ACT-06) sees ONLY PAYABLE_PARTNER (and its charge_documents), NEVER RECEIVABLE_CUSTOMER or its adjustments
    const { data: vmsCharges } = await vms
      .from('charges')
      .select('charge_id, direction')
      .in('charge_id', [testChargeCustId, testChargePartnerId]);
    expect(vmsCharges).toEqual([{ charge_id: testChargePartnerId, direction: 'PAYABLE_PARTNER' }]);

    const { data: vmsChargeDocs } = await vms
      .from('charge_documents')
      .select('document_id')
      .in('document_id', [testChargeDocCustId, testChargeDocPartnerId]);
    expect(vmsChargeDocs).toEqual([{ document_id: testChargeDocPartnerId }]);

    const { data: vmsCustAdj } = await vms
      .from('charge_adjustments')
      .select('adjustment_id')
      .eq('adjustment_id', testChargeAdjCustId);
    expect(vmsCustAdj ?? []).toEqual([]);

    for (const client of [rec, it, hubDhp, ons, spd]) {
      const { data: blockedChg } = await client
        .from('charges')
        .select('charge_id')
        .in('charge_id', [testChargeCustId, testChargePartnerId]);
      expect(blockedChg ?? []).toEqual([]);
    }

    // Period Snapshots segmentation:
    const { data: finSnaps } = await fin
      .from('period_snapshots')
      .select('snapshot_id')
      .in('snapshot_id', [testSnapBilId, testSnapKpiId]);
    expect(finSnaps?.length).toBe(2);

    // SPD (ACT-17) sees ONLY QUARTERLY_KPI, NEVER CUSTOMER_BILLING or its lines/adjustments
    const { data: spdSnaps } = await spd
      .from('period_snapshots')
      .select('snapshot_id, snapshot_type')
      .in('snapshot_id', [testSnapBilId, testSnapKpiId]);
    expect(spdSnaps).toEqual([{ snapshot_id: testSnapKpiId, snapshot_type: 'QUARTERLY_KPI' }]);

    const { data: spdBilLines } = await spd.from('snapshot_lines').select('line_id').eq('snapshot_id', testSnapBilId);
    expect(spdBilLines ?? []).toEqual([]);

    const { data: spdBilAdjs } = await spd
      .from('snapshot_adjustments')
      .select('snapshot_adjustment_id')
      .eq('snapshot_adjustment_id', testSnapAdjBilId);
    expect(spdBilAdjs ?? []).toEqual([]);

    for (const client of [rec, it, vms, hubDhp, ons, leg]) {
      const { data: noSnaps } = await client
        .from('period_snapshots')
        .select('snapshot_id')
        .in('snapshot_id', [testSnapBilId, testSnapKpiId]);
      expect(noSnaps ?? []).toEqual([]);
    }
  });

  it('2. ACT-04 WITH vs WITHOUT SEC-07 Exception across support_cases, case_events, evidences, evidence_links & workspace_documents + Fail-Closed CASE', async () => {
    const bd = await signInAs('ACT-01');
    const hubDhp = await signInAs('ACT-02-DHP');
    const hubQy = await signInAs('ACT-02-QY');
    const ops = await signInAs('ACT-03');
    const rec = await signInAs('ACT-04');
    const ons = await signInAs('ACT-05');
    const vms = await signInAs('ACT-06');
    const fin = await signInAs('ACT-10');
    const leg = await signInAs('ACT-11');
    const pm = await signInAs('ACT-12');
    const aud = await signInAs('ACT-13');
    const it = await signInAs('ACT-14');
    const spd = await signInAs('ACT-17');

    // A) Exact support_cases roles in HUB-DHP see SUPPORT_ONLY evidence & link
    for (const client of [hubDhp, ops, ons, leg, pm, aud]) {
      const { data: evRows, error } = await client
        .from('evidences')
        .select('evidence_id')
        .eq('evidence_id', testEvSupportId);
      expect(error).toBeNull();
      expect(evRows?.length).toBe(1);

      const { data: linkRows } = await client
        .from('evidence_links')
        .select('evidence_link_id')
        .eq('evidence_link_id', testEvLinkSupportId);
      expect(linkRows?.length).toBe(1);
    }

    // B) Non-support roles (BD, Cross-Hub QY, VMS, Finance, IT, SPD) see 0 rows on BOTH support_cases & SUPPORT_ONLY evidences
    for (const client of [bd, hubQy, vms, fin, it, spd]) {
      const { data: evRows } = await client.from('evidences').select('evidence_id').eq('evidence_id', testEvSupportId);
      expect(evRows ?? []).toEqual([]);
      const { data: scRows } = await client.from('support_cases').select('case_id').eq('case_id', 'CASE-01');
      expect(scRows ?? []).toEqual([]);
    }

    // C) ACT-04 WITHOUT SEC-07 Exception -> 0 rows across all 5 tables
    expect((await rec.from('support_cases').select('case_id').eq('case_id', 'CASE-01')).data ?? []).toEqual([]);
    expect((await rec.from('case_events').select('case_event_id').eq('case_event_id', testCaseEvent1Id)).data ?? []).toEqual([]);
    expect((await rec.from('evidences').select('evidence_id').eq('evidence_id', testEvSupportId)).data ?? []).toEqual([]);
    expect((await rec.from('evidence_links').select('evidence_link_id').eq('evidence_link_id', testEvLinkSupportId)).data ?? []).toEqual([]);
    expect((await rec.from('workspace_documents').select('doc_id').eq('doc_id', testWsdSupportId)).data ?? []).toEqual([]);

    // D) ACT-12 grants scoped SEC-07 exception on object_id = 'CASE-01' for usr-rec-01 (ACT-04)
    const sec07PolicyId = uniqueId('TEST-APOL-SEC07');
    tracker.track('access_policies', sec07PolicyId);
    const grantRes = await callRpc<{ ok: boolean; access_policy_id: string }>(
      pm,
      'rpc_create_access_exception',
      {
        p_action: 'CREATE',
        p_payload: {
          access_policy_id: sec07PolicyId,
          user_id: 'usr-rec-01',
          resource: 'support_cases',
          object_id: 'CASE-01',
          reason: 'TEST-W1 Kiểm chứng SEC-07 tạm thời cho CASE-01',
        },
      }
    );
    expect(grantRes.data?.ok).toBe(true);

    try {
      // ACT-04 WITH SEC-07 on CASE-01 now reads CASE-01 across all 5 tables!
      expect((await rec.from('support_cases').select('case_id').eq('case_id', 'CASE-01')).data?.length).toBe(1);
      expect((await rec.from('case_events').select('case_event_id').eq('case_event_id', testCaseEvent1Id)).data?.length).toBe(1);
      expect((await rec.from('evidences').select('evidence_id').eq('evidence_id', testEvSupportId)).data?.length).toBe(1);
      expect((await rec.from('evidence_links').select('evidence_link_id').eq('evidence_link_id', testEvLinkSupportId)).data?.length).toBe(1);
      expect((await rec.from('workspace_documents').select('doc_id').eq('doc_id', testWsdSupportId)).data?.length).toBe(1);

      // Scoped isolation: ACT-04 STILL cannot read CASE-02 or CASE-02's SUPPORT_ONLY evidence!
      expect((await rec.from('support_cases').select('case_id').eq('case_id', testSupportCase2Id)).data ?? []).toEqual([]);
      expect((await rec.from('evidences').select('evidence_id').eq('evidence_id', testEvSupport2Id)).data ?? []).toEqual([]);
    } finally {
      // E) ACT-12 expires SEC-07 exception -> ACT-04 immediately loses access back to 0 rows
      const expRes = await callRpc<{ ok: boolean }>(pm, 'rpc_create_access_exception', {
        p_action: 'EXPIRE',
        p_payload: { access_policy_id: sec07PolicyId },
      });
      expect(expRes.data?.ok).toBe(true);
    }

    expect((await rec.from('support_cases').select('case_id').eq('case_id', 'CASE-01')).data ?? []).toEqual([]);
    expect((await rec.from('case_events').select('case_event_id').eq('case_event_id', testCaseEvent1Id)).data ?? []).toEqual([]);
    expect((await rec.from('evidences').select('evidence_id').eq('evidence_id', testEvSupportId)).data ?? []).toEqual([]);
    expect((await rec.from('evidence_links').select('evidence_link_id').eq('evidence_link_id', testEvLinkSupportId)).data ?? []).toEqual([]);
    expect((await rec.from('workspace_documents').select('doc_id').eq('doc_id', testWsdSupportId)).data ?? []).toEqual([]);

    // F) Null-person D1_TIMESHEET ('EV-D1-01' -> D1P-01 in HUB-DHP) & Fail-closed unknown category
    expect((await hubDhp.from('evidences').select('evidence_id').eq('evidence_id', 'EV-D1-01')).data?.length).toBe(1);
    expect((await hubQy.from('evidences').select('evidence_id').eq('evidence_id', 'EV-D1-01')).data ?? []).toEqual([]);
    expect((await pm.from('evidences').select('evidence_id').eq('evidence_id', testEvUnknownId)).data ?? []).toEqual([]);
  });

  it('3. VMS Disputes, IT Admin (ACT-14) CV/Finance Isolation, Non-Recursive Approvals & Segmented Event Outbox/Inbox', async () => {
    const bd = await signInAs('ACT-01');
    const hubDhp = await signInAs('ACT-02-DHP');
    const hubQy = await signInAs('ACT-02-QY');
    const ops = await signInAs('ACT-03');
    const rec = await signInAs('ACT-04');
    const ons = await signInAs('ACT-05');
    const vms = await signInAs('ACT-06');
    const fin = await signInAs('ACT-10');
    const leg = await signInAs('ACT-11');
    const pm = await signInAs('ACT-12');
    const it = await signInAs('ACT-14');
    const spd = await signInAs('ACT-17');

    // VMS pricing & disputes: VMS & Finance read; Recruiter, Onsite, IT, SPD blocked
    expect((await vms.from('partner_terms').select('partner_term_id').limit(1)).data?.length).toBe(1);
    expect((await vms.from('source_attributions').select('attribution_id').eq('attribution_id', testAttrId)).data?.length).toBe(1);
    expect((await vms.from('dispute_claims').select('claim_id').eq('claim_id', testClaimId)).data?.length).toBe(1);
    expect((await vms.from('attribution_decisions').select('decision_id').eq('decision_id', testAttrDecId)).data?.length).toBe(1);

    for (const client of [rec, ons, it, spd, leg]) {
      expect((await client.from('partner_terms').select('partner_term_id').limit(1)).data ?? []).toEqual([]);
      expect((await client.from('source_attributions').select('attribution_id').eq('attribution_id', testAttrId)).data ?? []).toEqual([]);
      expect((await client.from('source_disputes').select('dispute_id').eq('dispute_id', 'DSP-01')).data ?? []).toEqual([]);
      expect((await client.from('dispute_claims').select('claim_id').eq('claim_id', testClaimId)).data ?? []).toEqual([]);
      expect((await client.from('attribution_decisions').select('decision_id').eq('decision_id', testAttrDecId)).data ?? []).toEqual([]);
    }

    // Customer contacts, submissions, consents, CV workspace_documents, exports & retention:
    expect((await bd.from('customer_contacts').select('contact_id').eq('contact_id', testContactDhpId)).data?.length).toBe(1);
    for (const client of [rec, leg, it, hubQy, spd, vms]) {
      expect((await client.from('customer_contacts').select('contact_id').eq('contact_id', testContactDhpId)).data ?? []).toEqual([]);
    }

    for (const client of [rec, leg]) {
      expect((await client.from('application_submissions').select('submission_id').eq('submission_id', testSubDhpId)).data?.length).toBe(1);
      expect((await client.from('consents').select('consent_id').eq('consent_id', testConsentSubId)).data?.length).toBe(1);
      expect((await client.from('workspace_documents').select('doc_id').eq('doc_id', testWsdCvId)).data?.length).toBe(1);
    }
    for (const client of [it, fin, bd, hubQy, spd, vms]) {
      expect((await client.from('application_submissions').select('submission_id').eq('submission_id', testSubDhpId)).data ?? []).toEqual([]);
      expect((await client.from('consents').select('consent_id').eq('consent_id', testConsentSubId)).data ?? []).toEqual([]);
      expect((await client.from('workspace_documents').select('doc_id').eq('doc_id', testWsdCvId)).data ?? []).toEqual([]);
    }

    expect((await pm.from('workspace_documents').select('doc_id').eq('doc_id', testWsdUnknownId)).data ?? []).toEqual([]);

    for (const client of [ons, leg, it]) {
      expect((await client.from('data_requests').select('request_id').eq('request_id', testDataReqDhpId)).data?.length).toBe(1);
    }
    for (const client of [rec, hubQy, fin, vms, spd]) {
      expect((await client.from('data_requests').select('request_id').eq('request_id', testDataReqDhpId)).data ?? []).toEqual([]);
    }

    expect((await leg.from('retention_policies').select('retention_policy_id').eq('retention_policy_id', testRetPolicyId)).data?.length).toBe(1);
    expect((await rec.from('retention_policies').select('retention_policy_id').eq('retention_policy_id', testRetPolicyId)).data ?? []).toEqual([]);

    expect((await fin.from('data_export_requests').select('export_id').eq('export_id', testExportDhpId)).data?.length).toBe(1);
    expect((await rec.from('data_export_requests').select('export_id').eq('export_id', testExportDhpId)).data ?? []).toEqual([]);

    // Non-recursive Approvals & Approval Steps (Creator BD + Approver PM + Finance read; IT & Recruiter blocked)
    for (const client of [bd, pm, fin]) {
      const { data: apr, error: aprErr } = await client.from('approvals').select('approval_id').eq('approval_id', testApprovalFinId);
      expect(aprErr).toBeNull();
      expect(apr?.length).toBe(1);

      const { data: step, error: stepErr } = await client
        .from('approval_steps')
        .select('approval_step_id')
        .eq('approval_step_id', testApprovalStepFinId);
      expect(stepErr).toBeNull();
      expect(step?.length).toBe(1);
    }
    for (const client of [it, rec, hubDhp, hubQy, spd, vms]) {
      const { data: apr, error: aprErr } = await client.from('approvals').select('approval_id').eq('approval_id', testApprovalFinId);
      expect(aprErr).toBeNull();
      expect(apr ?? []).toEqual([]);

      const { data: step, error: stepErr } = await client
        .from('approval_steps')
        .select('approval_step_id')
        .eq('approval_step_id', testApprovalStepFinId);
      expect(stepErr).toBeNull();
      expect(step ?? []).toEqual([]);
    }

    // Event Inbox & Outbox
    expect((await ops.from('event_inbox').select('inbox_id').eq('inbox_id', testInboxDhpId)).data?.length).toBe(1);
    expect((await rec.from('event_inbox').select('inbox_id').eq('inbox_id', testInboxDhpId)).data ?? []).toEqual([]);
    expect((await fin.from('event_inbox').select('inbox_id').eq('inbox_id', testInboxDhpId)).data ?? []).toEqual([]);

    expect(
      (await fin.from('event_outbox').select('outbox_id').in('outbox_id', [testOutboxFinId, testOutboxKpiId])).data
    ).toEqual([{ outbox_id: testOutboxFinId }]);
    expect(
      (await spd.from('event_outbox').select('outbox_id').in('outbox_id', [testOutboxFinId, testOutboxKpiId])).data
    ).toEqual([{ outbox_id: testOutboxKpiId }]);
    expect(
      (await it.from('event_outbox').select('outbox_id').in('outbox_id', [testOutboxFinId, testOutboxKpiId])).data ?? []
    ).toEqual([]);

    // Private helper schema `app_rls` is NOT exposed over PostgREST /rpc/*
    const { error: hiddenRpcErr } = await it.rpc('can_read_approval', {
      p_approval_id: testApprovalFinId,
    });
    expect(hiddenRpcErr).not.toBeNull();
  });

  it('4. Valid D1_PROPOSAL Approval: creator, assigned approver & unassigned role approver read; cross-hub & unrelated roles blocked', async () => {
    const ons = await signInAs('ACT-05'); // creator: usr-ons-01 (HUB-DHP, HUB-QY)
    const hubDhp = await signInAs('ACT-02-DHP'); // assigned approver: usr-hub-dhp (HUB-DHP)
    const hubQy = await signInAs('ACT-02-QY'); // cross-hub: usr-hub-qy (HUB-QY)
    const ops = await signInAs('ACT-03'); // unassigned role approver: usr-ops-huu (ALL)
    const rec = await signInAs('ACT-04'); // unrelated role
    const itAdmin = await signInAs('ACT-14'); // IT admin (isolated from D1_PROPOSAL approval)

    const aprId = uniqueId('TEST-W1-APR-D1');
    const stepId = uniqueId('TEST-W1-APRS-D1');

    // Use existing valid HUB-DHP proposal D1P-01 from seed.sql
    await mustInsert('approvals', {
      approval_id: aprId,
      object_type: 'D1_PROPOSAL',
      object_id: 'D1P-01',
      requested_by: 'usr-ons-01',
      approval_status: 'PENDING',
      approval_purpose: 'TEST-W1 Duyệt đề xuất D1 hợp lệ (HUB-DHP)',
    });
    await mustInsert('approval_steps', {
      approval_step_id: stepId,
      approval_id: aprId,
      step_order: 1,
      approver_id: 'usr-hub-dhp',
      decision: 'PENDING',
      decision_reason: 'Chờ duyệt D1_PROPOSAL',
    });

    try {
      // 1) Creator (usr-ons-01), Assigned Approver (usr-hub-dhp), and Unassigned Role Approver (ACT-03) ALL read both tables
      for (const client of [ons, hubDhp, ops]) {
        const { data: apr, error: aprErr } = await client
          .from('approvals')
          .select('approval_id')
          .eq('approval_id', aprId);
        expect(aprErr).toBeNull();
        expect(apr?.length).toBe(1);

        const { data: step, error: stepErr } = await client
          .from('approval_steps')
          .select('approval_step_id')
          .eq('approval_step_id', stepId);
        expect(stepErr).toBeNull();
        expect(step?.length).toBe(1);
      }

      // 2) Cross-hub (HUB-QY) & unrelated roles (ACT-04, ACT-14) are strictly blocked (0 rows)
      for (const client of [hubQy, rec, itAdmin]) {
        const { data: apr, error: aprErr } = await client
          .from('approvals')
          .select('approval_id')
          .eq('approval_id', aprId);
        expect(aprErr).toBeNull();
        expect(apr ?? []).toEqual([]);

        const { data: step, error: stepErr } = await client
          .from('approval_steps')
          .select('approval_step_id')
          .eq('approval_step_id', stepId);
        expect(stepErr).toBeNull();
        expect(step ?? []).toEqual([]);
      }
    } finally {
      await adminClient.from('approval_steps').delete().eq('approval_step_id', stepId);
      await adminClient.from('approvals').delete().eq('approval_id', aprId);
    }
  });
});
