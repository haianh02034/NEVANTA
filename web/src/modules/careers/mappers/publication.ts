import type { Locale, PublicationDraft, PublicationEvent, WebAsset, WebContent, WebPublication } from '../../../types/domain';
import { type DbRow, str, optStr, num, bool, strArr, obj, dateSlice } from '../../../lib/mappers/shared';

export function mapWebPublication(r: DbRow): WebPublication {
  return {
    publicationId: str(r.publication_id),
    requisitionId: str(r.requisition_id),
    jdVersionId: str(r.jd_version_id),
    hubId: optStr(r.hub_id),
    contentId: optStr(r.content_id),
    contentGroupId: optStr(r.content_group_id),
    slug: str(r.slug ?? r.publication_id),
    locale: (optStr(r.locale) as Locale | undefined) ?? 'vi',
    hubName: str(r.hub_name),
    locationVi: str(r.location_vi),
    locationEn: str(r.location_en),
    titleVi: str(r.title_vi),
    titleEn: str(r.title_en),
    summaryVi: str(r.summary_vi),
    summaryEn: str(r.summary_en),
    requirementsVi: strArr(r.requirements_vi),
    requirementsEn: strArr(r.requirements_en),
    benefitsVi: strArr(r.benefits_vi),
    benefitsEn: strArr(r.benefits_en),
    salaryDisplayVi: str(r.salary_display_vi),
    salaryDisplayEn: str(r.salary_display_en),
    shiftVi: str(r.shift_vi),
    shiftEn: str(r.shift_en),
    allowedFields: strArr(r.allowed_fields),
    publicationStatus: str(r.status, 'DRAFT') as WebPublication['publicationStatus'],
    publishedBy: optStr(r.published_by),
    approvedBy: optStr(r.approved_by),
    publishedAt: optStr(r.published_at),
    validFrom: optStr(r.valid_from),
    expiresAt: dateSlice(r.valid_to),
    revokedAt: optStr(r.revoked_at),
  };
}

export function mapPublicationDraft(r: DbRow): PublicationDraft {
  return {
    draftId: str(r.draft_id),
    jdVersionId: str(r.jd_version_id),
    createdBy: str(r.created_by),
    draftStatus: str(r.draft_status, 'DRAFT') as PublicationDraft['draftStatus'],
    allowedFields: strArr(r.allowed_fields),
    payload: obj(r.payload),
    submittedAt: optStr(r.submitted_at),
    createdAt: str(r.created_at),
  };
}

export function mapWebContent(r: DbRow): WebContent {
  return {
    contentId: str(r.content_id),
    draftId: optStr(r.draft_id),
    contentGroupId: str(r.content_group_id),
    locale: str(r.locale, 'vi') as Locale,
    title: str(r.title),
    body: str(r.body),
    status: str(r.status, 'DRAFT') as WebContent['status'],
    contentVersion: num(r.content_version, 1),
    createdAt: str(r.created_at),
  };
}

export function mapWebAsset(r: DbRow): WebAsset {
  return {
    assetId: str(r.asset_id),
    contentId: str(r.content_id),
    assetUrl: str(r.asset_url),
    assetType: str(r.asset_type, 'IMAGE') as WebAsset['assetType'],
    usageRights: str(r.usage_rights),
    rightsExpireAt: optStr(r.rights_expire_at),
    status: str(r.status, 'ACTIVE') as WebAsset['status'],
  };
}

export function mapPublicationEvent(r: DbRow): PublicationEvent {
  return {
    publicationEventId: str(r.publication_event_id),
    publicationId: str(r.publication_id),
    actorId: str(r.actor_id),
    eventType: str(r.event_type),
    reason: str(r.reason),
    occurredAt: str(r.occurred_at),
  };
}

