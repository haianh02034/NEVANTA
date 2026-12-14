import type { Locale } from './auth';

export type WebPublicationStatus =
  | 'DRAFT'
  | 'IN_REVIEW'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'SUPERSEDED'
  | 'REVOKED'
  | 'EXPIRED'
  | 'PUBLISH_FAILED';

export interface WebPublication {
  publicationId: string;
  requisitionId: string;
  jdVersionId: string;
  hubId?: string;
  contentId?: string;
  contentGroupId?: string;
  slug: string;
  locale?: Locale;
  hubName: string;
  locationVi: string;
  locationEn: string;
  titleVi: string;
  titleEn: string;
  summaryVi: string;
  summaryEn: string;
  requirementsVi: string[];
  requirementsEn: string[];
  benefitsVi: string[];
  benefitsEn: string[];
  salaryDisplayVi: string;
  salaryDisplayEn: string;
  shiftVi: string;
  shiftEn: string;
  allowedFields: string[];
  publicationStatus: WebPublicationStatus;
  publishedBy?: string;
  approvedBy?: string;
  publishedAt?: string;
  validFrom?: string;
  expiresAt: string;
  revokedAt?: string;
}

export interface PublicationDraft {
  draftId: string;
  jdVersionId: string;
  createdBy: string;
  draftStatus: 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';
  allowedFields: string[];
  payload: Record<string, unknown>;
  submittedAt?: string;
  createdAt: string;
}

export interface WebContent {
  contentId: string;
  draftId?: string;
  contentGroupId: string;
  locale: Locale;
  title: string;
  body: string;
  status: WebPublicationStatus;
  contentVersion: number;
  createdAt: string;
}

export interface WebAsset {
  assetId: string;
  contentId: string;
  assetUrl: string;
  assetType: 'IMAGE' | 'BANNER' | 'VIDEO' | 'DOC';
  usageRights: string;
  rightsExpireAt?: string;
  status: 'ACTIVE' | 'EXPIRED' | 'REVOKED';
}

export interface PublicationEvent {
  publicationEventId: string;
  publicationId: string;
  actorId: string;
  eventType: string;
  reason: string;
  occurredAt: string;
}

// ---------------------------------------------------------------------------
// 2. ATS & Onsite
// ---------------------------------------------------------------------------
