import type {
  ContentModerationStatus,
  ContentPermissionKey,
  ContentTypeDefinition,
  VisibilityScope,
  ContentLifecycleStatus,
} from '../../../../packages/shared/src/contentPublishing.js';
import {
  ACTIVE_VISIBLE_STATUSES,
  listContentTypeDefinitions,
} from '../../../../packages/shared/src/contentPublishing.js';
import { isLiveDatabaseConfigured } from '../../config/env.js';
import { isPrivilegedRole, type VerifiedFirebaseAuth } from '../../middleware/requireFirebaseAuth.js';
import { isUuidString, resolveProfileUuidByAuthUid, supabaseAdmin } from '../../services/dbService.js';
import { isStoreOwnedByUser } from '../vendors/vendorService.js';

export interface ContentOwnershipSubject {
  authorUid: string;
  businessId?: string | null;
  visibility: VisibilityScope;
  lifecycleStatus: ContentLifecycleStatus;
  moderationStatus: ContentModerationStatus;
  expiresAt?: string | null;
}

// In-memory store membership overrides for non-DB environments and unit tests
const memoryBusinessMembershipMap = new Map<string, Map<string, { status: 'active' | 'suspended' | 'revoked' }>>();

export function setMemoryBusinessMembership(
  businessId: string,
  authUid: string,
  status: 'active' | 'suspended' | 'revoked'
): void {
  let byUser = memoryBusinessMembershipMap.get(businessId);
  if (!byUser) {
    byUser = new Map();
    memoryBusinessMembershipMap.set(businessId, byUser);
  }
  byUser.set(authUid, { status });
}

export function clearMemoryBusinessMemberships(): void {
  memoryBusinessMembershipMap.clear();
}

export function resolveUserContentPermissions(auth?: any): Set<ContentPermissionKey> {
  const perms = new Set<ContentPermissionKey>();
  const uid = auth?.uid || auth?.id;
  if (!uid) return perms;

  // Every authenticated PaikarMart user can publish personal content, demands, reviews, listings & articles
  perms.add('content.create');
  perms.add('content.publish');
  perms.add('content.schedule');
  perms.add('content.archive');
  perms.add('content.delete');
  perms.add('content.publish.product');
  perms.add('content.publish.service');
  perms.add('content.publish.article');
  perms.add('content.publish.offer');
  perms.add('content.use_ai');
  perms.add('content.use_external_ai');

  if (auth.isVendor || auth.role === 'vendor' || auth.roles?.includes('vendor')) {
    perms.add('content.manage.business');
  }

  if (isPrivilegedRole(auth) || auth.role === 'admin') {
    perms.add('content.manage.business');
    perms.add('content.moderate');
    perms.add('content.manage.jobs');
  }

  return perms;
}

export function hasAllPermissionsForContentType(
  arg1: any,
  arg2: any
): boolean {
  let def: ContentTypeDefinition | null = null;
  let granted: Set<ContentPermissionKey>;

  if (typeof arg1 === 'string' || (arg1 && typeof arg1.id === 'string' && arg1.category)) {
    def = typeof arg1 === 'string' ? (listContentTypeDefinitions().find((d) => d.id === arg1) || null) : arg1;
    if (arg2 instanceof Set) {
      granted = arg2;
    } else {
      granted = resolveUserContentPermissions(arg2);
    }
  } else {
    granted = resolveUserContentPermissions(arg1);
    def = typeof arg2 === 'string' ? (listContentTypeDefinitions().find((d) => d.id === arg2) || null) : arg2;
  }

  if (!def) return false;
  return def.requiredPermissions.every((perm) => granted.has(perm));
}

export function filterContentTypesForUser(auth?: VerifiedFirebaseAuth): ContentTypeDefinition[] {
  const all = listContentTypeDefinitions();
  if (!auth?.uid && !(auth as any)?.id) return all;
  const granted = resolveUserContentPermissions(auth);
  return all.filter((def) => def.requiredPermissions.every((perm) => granted.has(perm)));
}

export async function verifyBusinessContextAccess(
  authOrUid: any,
  businessId?: string | null
): Promise<{ allowed: boolean; reason?: string } & boolean> {
  const uid = typeof authOrUid === 'string' ? authOrUid : (authOrUid?.uid || authOrUid?.id);
  const auth = typeof authOrUid === 'object' && authOrUid !== null ? authOrUid : { uid };
  const cleanBizId = typeof businessId === 'string' ? businessId.trim() : '';
  if (!cleanBizId) {
    const res = Object.assign(Promise.resolve(true), { allowed: true });
    return res as any;
  }
  if (!uid) {
    const res = Object.assign(Promise.resolve(false), { allowed: false, reason: 'Authentication required to publish on behalf of a business.' });
    return res as any;
  }

  // Check explicit in-memory membership override first (supports revocation tests & fallback mode)
  const memMap = memoryBusinessMembershipMap.get(cleanBizId);
  if (memMap && memMap.has(uid)) {
    const entry = memMap.get(uid)!;
    if (entry.status !== 'active') {
      const res = Object.assign(Promise.resolve(false), { allowed: false, reason: 'Business membership is suspended or revoked.' });
      return res as any;
    }
    const res = Object.assign(Promise.resolve(true), { allowed: true });
    return res as any;
  }

  if (isPrivilegedRole(auth) || auth.role === 'admin') {
    const res = Object.assign(Promise.resolve(true), { allowed: true });
    return res as any;
  }

  if (supabaseAdmin && isLiveDatabaseConfigured() && isUuidString(cleanBizId)) {
    try {
      const profileId = auth.profileId || (await resolveProfileUuidByAuthUid(uid));
      if (!profileId) {
        const res = Object.assign(Promise.resolve(false), { allowed: false, reason: 'Profile record not found for business authorization.' });
        return res as any;
      }

      const { data: storeRow } = await supabaseAdmin
        .from('stores')
        .select('id, owner_id, status')
        .eq('id', cleanBizId)
        .maybeSingle();

      if (storeRow) {
        if (storeRow.status && storeRow.status !== 'active' && storeRow.status !== 'pending') {
          const res = Object.assign(Promise.resolve(false), { allowed: false, reason: 'Target store is suspended or inactive.' });
          return res as any;
        }
        if (String(storeRow.owner_id) === profileId) {
          const res = Object.assign(Promise.resolve(true), { allowed: true });
          return res as any;
        }
      }

      const { data: membershipRow } = await supabaseAdmin
        .from('vendor_memberships')
        .select('id, status')
        .eq('vendor_profile_id', cleanBizId)
        .eq('user_id', profileId)
        .maybeSingle();

      if (membershipRow && membershipRow.status === 'active') {
        const res = Object.assign(Promise.resolve(true), { allowed: true });
        return res as any;
      }

      const res = Object.assign(Promise.resolve(false), { allowed: false, reason: 'You do not have active permission for the selected business store.' });
      return res as any;
    } catch {
      const res = Object.assign(Promise.resolve(false), { allowed: false, reason: 'Unable to verify business membership.' });
      return res as any;
    }
  }

  if (await isStoreOwnedByUser(cleanBizId, uid)) {
    const res = Object.assign(Promise.resolve(true), { allowed: true });
    return res as any;
  }

  const res = Object.assign(Promise.resolve(false), {
    allowed: false,
    reason: 'You do not have active membership for this business store.',
  });
  return res as any;
}

export function isContentVisibleToViewer(
  record: any,
  viewerAuthOrUid?: any,
  viewerRoleOrNowMs?: any
): boolean {
  const viewerUid = typeof viewerAuthOrUid === 'string' ? viewerAuthOrUid : viewerAuthOrUid?.uid;
  const viewerRole = typeof viewerRoleOrNowMs === 'string' ? viewerRoleOrNowMs : (typeof viewerAuthOrUid === 'object' ? viewerAuthOrUid?.role : undefined);
  const nowMs = typeof viewerRoleOrNowMs === 'number' ? viewerRoleOrNowMs : Date.now();

  const authorUid = record.authorUid || record.authorId;

  if (record.lifecycleStatus === 'deleted') {
    return false;
  }

  if (viewerRole === 'admin' || (typeof viewerAuthOrUid === 'object' && isPrivilegedRole(viewerAuthOrUid))) {
    return true;
  }

  const isOwner = Boolean(viewerUid && authorUid === viewerUid);
  if (isOwner) {
    return true;
  }

  if (record.moderationStatus && record.moderationStatus !== 'approved') {
    return false;
  }

  if (record.lifecycleStatus && !ACTIVE_VISIBLE_STATUSES.has(record.lifecycleStatus)) {
    return false;
  }

  if (record.expiresAt) {
    const expMs = Date.parse(record.expiresAt);
    if (!Number.isNaN(expMs) && expMs <= nowMs) {
      return false;
    }
  }

  if (record.visibility === 'private') {
    return false;
  }

  if (record.visibility === 'business_only') {
    return Boolean(viewerRole === 'vendor' || (typeof viewerAuthOrUid === 'object' && viewerAuthOrUid?.isVendor));
  }

  return true;
}

export function isContentOwnerOrModerator(
  authorUid: string,
  auth?: VerifiedFirebaseAuth
): boolean {
  if (!auth?.uid) return false;
  if (authorUid === auth.uid) return true;
  return isPrivilegedRole(auth);
}
