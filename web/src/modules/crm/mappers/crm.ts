import type { Campaign, Customer, CustomerContact, Hub, JdVersion, JobCatalogItem, KpiTarget, Requisition, Site, SkillsCatalogItem } from '../../../types/domain';
import { type DbRow, str, optStr, num, bool, strArr, obj, dateSlice } from '../../../lib/mappers/shared';

export function mapHub(r: DbRow): Hub {
  return {
    hubId: str(r.hub_id),
    code: str(r.code),
    name: str(r.name),
    region: str(r.region),
    status: optStr(r.status),
    coordinatorUserId: str(r.coordinator_user_id),
  };
}

export function mapCustomer(r: DbRow): Customer {
  return {
    customerId: str(r.customer_id),
    code: str(r.code),
    name: str(r.name),
    industry: str(r.industry),
    hubId: str(r.hub_id),
    taxCode: str(r.tax_code),
    status: (str(r.status, 'ACTIVE') as Customer['status']),
    accountOwnerId: str(r.account_owner_id, 'usr-bd-01'),
    pilotStatus: optStr(r.pilot_status),
    dataSharingScope: optStr(r.data_sharing_scope),
    primaryContact: optStr(r.primary_contact),
    verificationSource: optStr(r.verification_source),
  };
}

export function mapCustomerContact(r: DbRow): CustomerContact {
  return {
    contactId: str(r.contact_id),
    customerId: str(r.customer_id),
    siteId: optStr(r.site_id),
    fullName: str(r.full_name),
    title: str(r.role_title),
    email: str(r.email),
    phone: str(r.phone_masked),
    isPrimary: bool(r.is_primary, false),
    canConfirmD1: bool(r.can_confirm_d1, true),
    canConfirmDx: bool(r.can_confirm_dx, true),
    active: bool(r.active, true),
  };
}

export function mapSite(r: DbRow): Site {
  return {
    siteId: str(r.site_id),
    customerId: str(r.customer_id),
    hubId: str(r.hub_id),
    code: str(r.code ?? r.site_id),
    name: str(r.name),
    address: str(r.address),
    status: optStr(r.status),
  };
}

export function mapCampaign(r: DbRow): Campaign {
  return {
    campaignId: str(r.campaign_id),
    customerId: str(r.customer_id),
    hubId: optStr(r.hub_id),
    code: optStr(r.code),
    name: str(r.name),
    targetHeadcount: num(r.target_headcount, 50),
    startDate: dateSlice(r.start_date),
    endDate: dateSlice(r.end_date),
    status: str(r.status, 'ACTIVE') as Campaign['status'],
  };
}

export function mapRequisition(r: DbRow): Requisition {
  return {
    requisitionId: str(r.requisition_id),
    code: str(r.code),
    customerId: str(r.customer_id),
    siteId: str(r.site_id),
    hubId: str(r.hub_id),
    campaignId: str(r.campaign_id),
    jobCatalogId: str(r.job_catalog_id),
    title: str(r.title),
    headcount: num(r.target_headcount, 1),
    filledCount: num(r.filled_count, 0),
    status: str(r.status, 'OPEN') as Requisition['status'],
    activeJdVersionId: str(r.active_jd_version_id),
    hiringType: optStr(r.hiring_type),
    neededBy: optStr(r.needed_by),
    closedAt: optStr(r.closed_at),
    createdBy: str(r.created_by, 'usr-bd-01'),
    createdAt: dateSlice(r.created_at),
  };
}

export function mapJdVersion(r: DbRow): JdVersion {
  const reqArr = strArr(r.requirements);
  const fallbackReq = str(r.requirements_vi)
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    jdVersionId: str(r.jd_version_id),
    requisitionId: str(r.requisition_id),
    versionNumber: num(r.version_number, 1),
    titleVi: str(r.title_vi),
    titleEn: str(r.title_en),
    salaryRange: str(r.salary_range),
    shiftPattern: str(r.shift_pattern),
    requirements: reqArr.length > 0 ? reqArr : fallbackReq,
    benefits: strArr(r.benefits),
    internalNotes: str(r.internal_notes),
    lifecycleStatus: str(r.lifecycle_status, 'DRAFT') as JdVersion['lifecycleStatus'],
    createdBy: str(r.created_by),
    confirmedBy: optStr(r.confirmed_by),
    confirmedAt: optStr(r.confirmed_at),
    changeSummary: str(r.change_summary),
    sourceDocId: optStr(r.source_doc_id),
    supersededBy: optStr(r.superseded_by),
    approvalId: optStr(r.approval_id),
    effectiveAt: optStr(r.effective_at),
    effectiveTo: optStr(r.effective_to),
  };
}

export function mapJobCatalog(r: DbRow): JobCatalogItem {
  return {
    jobId: str(r.job_id),
    jobCode: str(r.job_code),
    jobName: str(r.job_name),
    occupationGroup: str(r.occupation_group),
    serviceLine: str(r.service_line),
    status: str(r.status, 'ACTIVE') as JobCatalogItem['status'],
    approvalId: optStr(r.approval_id),
  };
}

export function mapSkillsCatalog(r: DbRow): SkillsCatalogItem {
  return {
    skillId: str(r.skill_id),
    skillCode: str(r.skill_code),
    skillName: str(r.skill_name),
    skillCategory: str(r.skill_category),
    status: str(r.status, 'ACTIVE') as SkillsCatalogItem['status'],
    approvalId: optStr(r.approval_id),
  };
}

export function mapKpiTarget(r: DbRow): KpiTarget {
  return {
    targetId: str(r.target_id),
    hubId: str(r.hub_id),
    customerId: optStr(r.customer_id),
    kpiCode: str(r.kpi_code),
    targetValue: num(r.target_value, 0),
    periodCode: str(r.period_code),
    status: str(r.status, 'DRAFT') as KpiTarget['status'],
    approvalId: optStr(r.approval_id),
    createdBy: optStr(r.created_by),
    approvedBy: optStr(r.approved_by),
    effectiveAt: str(r.effective_at),
  };
}

