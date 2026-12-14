import type { ActorRoleId, Locale, OnBehalfOfMeta } from './auth';

export interface Person {
  personId: string;
  code: string; // UV-01..UV-05
  fullName: string;
  phoneMasked: string;
  phoneHash: string;
  cccdMasked: string;
  cccdHash: string;
  dobYear: number;
  dateOfBirth?: string | null;
  gender?: 'Nam' | 'Nữ' | 'Khác';
  hubId: string;
  sourceChannel: 'WEB_DIRECT' | 'INTERNAL_RECRUITER' | 'PARTNER_VMS';
  verified: boolean;
  verificationStatus?: string;
  mergedIntoPersonId?: string;
  isAnonymized?: boolean;
}

export interface RevealedPersonPii {
  personId: string;
  phone: string;
  nationalId: string;
  address?: string | null;
}

export interface ConsentRecord {
  consentId: string;
  personId?: string;
  consentType: string;
  noticeVersion: string;
  purpose: string;
  consentStatus: 'GRANTED' | 'WITHDRAWN';
  grantedAt: string;
  withdrawnAt?: string;
}

export interface ApplicationSubmission {
  submissionId: string;
  personId?: string;
  receiptId: string;
  idempotencyKey: string;
  publicationId: string;
  requisitionId: string;
  jdVersionId?: string;
  sourceChannel?: 'WEB_DIRECT' | 'INTERNAL_RECRUITER' | 'PARTNER_VMS';
  partnerId?: string;
  fullName: string;
  phoneMasked: string;
  consentGranted: boolean;
  consentVersion: string;
  consentId?: string;
  correlationId?: string;
  locale?: Locale;
  submittedPayload?: Record<string, unknown>;
  submittedAt: string;
  status: 'RECEIVED' | 'DUPLICATE_FLAGGED' | 'LINKED' | 'REJECTED';
  linkedApplicationId?: string;
}

export type ApplicationStatus =
  | 'PENDING_VERIFICATION'
  | 'RECEIVED'
  | 'SCREENING'
  | 'INTERVIEWING'
  | 'NO_SHOW'
  | 'OFFERED'
  | 'OFFER_ACCEPTED'
  | 'D1_CONFIRMED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'OFFER_EXPIRED'
  | 'MERGED';

export interface ApplicationStatusHistoryItem {
  historyId: string;
  fromStatus: ApplicationStatus | 'NEW';
  toStatus: ApplicationStatus;
  jdVersionId: string;
  changedBy: string;
  changedAt: string;
  note?: string;
}

export interface Application {
  applicationId: string;
  personId: string;
  requisitionId: string;
  jdVersionId: string;
  customerId: string;
  hubId: string;
  siteId: string;
  applicationStatus: ApplicationStatus;
  sourceChannel: 'WEB_DIRECT' | 'INTERNAL_RECRUITER' | 'PARTNER_VMS';
  partnerId?: string;
  jobFitScore?: number;
  interviewDate?: string;
  offerSalary?: number;
  createdAt: string;
  history: ApplicationStatusHistoryItem[];
}

export interface InterviewAppointment {
  appointmentId: string;
  applicationId: string;
  jdVersionId: string;
  rescheduledFromId?: string;
  appointmentNo: number;
  scheduledAt: string;
  location: string;
  appointmentStatus: 'SCHEDULED' | 'RESCHEDULED' | 'COMPLETED' | 'CANCELLED';
  attendanceStatus: 'PENDING' | 'ATTENDED' | 'NO_SHOW';
  attendedAt?: string;
  createdBy: string;
  createdAt: string;
}

export interface DuplicateCandidate {
  candidateId: string;
  submissionId?: string;
  primaryPersonId: string;
  suspectedPersonId: string;
  matchReason: string;
  confidence: number;
  status: 'OPEN' | 'MERGED' | 'DISMISSED';
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface PersonMergeHistory {
  mergeId: string;
  targetPersonId: string;
  oldPersonId: string;
  approvalId?: string;
  mergeReason: string;
  isReverted: boolean;
  revertedByApprovalId?: string;
  mergedAt: string;
  revertedAt?: string;
}

export type D1ProposalStatus =
  | 'DRAFT'
  | 'CUSTOMER_CONFIRMED'
  | 'PENDING_CHECK'
  | 'APPROVED'
  | 'CONFIRMED'
  | 'REJECTED';

export interface D1Proposal {
  proposalId: string;
  applicationId: string;
  personId: string;
  customerId: string;
  siteId: string;
  hubId: string;
  requisitionId: string;
  proposedD1Date: string; // YYYY-MM-DD
  proposalStatus: D1ProposalStatus;
  mode?: 'SINGLE' | 'BATCH';
  batchCode?: string;
  shift?: string;
  customerContactId?: string;
  approvalId?: string;
  idempotencyKey?: string;
  onBehalfOfMeta: OnBehalfOfMeta;
  recordedAt?: string;
  checkedBy?: string;
  checkedAt?: string;
  rejectReason?: string;
}

// ---------------------------------------------------------------------------
// 3. VMS Partner Management
// ---------------------------------------------------------------------------
