import type { ActorRoleId } from './auth';

export interface Hub {
  hubId: string;
  code: string;
  name: string;
  region: string;
  status?: string;
  coordinatorUserId: string;
}

export interface Customer {
  customerId: string;
  code: string;
  name: string;
  industry: string;
  hubId: string;
  taxCode: string;
  status: 'ACTIVE' | 'PAUSED' | 'CLOSED' | 'INACTIVE';
  accountOwnerId: string;
  pilotStatus?: string;
  dataSharingScope?: string;
  primaryContact?: string;
  verificationSource?: string;
}

export interface CustomerContact {
  contactId: string;
  customerId: string;
  siteId?: string;
  fullName: string;
  title: string;
  email: string;
  phone: string;
  isPrimary?: boolean;
  canConfirmD1: boolean;
  canConfirmDx: boolean;
  active: boolean;
}

export interface Site {
  siteId: string;
  customerId: string;
  hubId: string;
  code: string;
  name: string;
  address: string;
  status?: string;
}

export interface Campaign {
  campaignId: string;
  customerId: string;
  hubId?: string;
  code?: string;
  name: string;
  targetHeadcount: number;
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'PAUSED' | 'CLOSED';
}

export type RequisitionStatus = 'OPEN' | 'PAUSED' | 'CLOSED';

export interface Requisition {
  requisitionId: string;
  code: string;
  customerId: string;
  siteId: string;
  hubId: string;
  campaignId: string;
  jobCatalogId: string;
  title: string;
  headcount: number;
  filledCount: number;
  status: RequisitionStatus;
  activeJdVersionId: string;
  hiringType?: string;
  neededBy?: string;
  closedAt?: string;
  createdBy: string;
  createdAt: string;
}

export type JdLifecycleStatus =
  | 'DRAFT'
  | 'PENDING_CONFIRMATION'
  | 'CONFIRMED'
  | 'SUPERSEDED'
  | 'EXPIRED';

export interface JdVersion {
  jdVersionId: string;
  requisitionId: string;
  versionNumber: number;
  titleVi: string;
  titleEn: string;
  salaryRange: string;
  shiftPattern: string;
  requirements: string[];
  benefits: string[];
  internalNotes: string; // Excluded from public web
  lifecycleStatus: JdLifecycleStatus;
  createdBy: string;
  confirmedBy?: string;
  confirmedAt?: string;
  changeSummary: string;
  sourceDocId?: string;
  supersededBy?: string;
  approvalId?: string;
  effectiveAt?: string;
  effectiveTo?: string;
}

export interface JobCatalogItem {
  jobId: string;
  jobCode: string;
  jobName: string;
  occupationGroup: string;
  serviceLine: string;
  status: 'ACTIVE' | 'DEPRECATED';
  approvalId?: string;
}

export interface SkillsCatalogItem {
  skillId: string;
  skillCode: string;
  skillName: string;
  skillCategory: string;
  status: 'ACTIVE' | 'DEPRECATED';
  approvalId?: string;
}

export interface KpiTarget {
  targetId: string;
  hubId: string;
  customerId?: string;
  kpiCode: string;
  targetValue: number;
  periodCode: string;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'SUPERSEDED';
  approvalId?: string;
  createdBy?: string;
  approvedBy?: string;
  effectiveAt: string;
}

