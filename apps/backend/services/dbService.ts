import { supabase, supabaseAdmin } from '../config/supabaseAdmin.js';
import { isSafeMediaUrl } from './storageService.js';

export { supabase, supabaseAdmin };

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuidString(value?: string | null): boolean {
  return Boolean(value && UUID_REGEX.test(value.trim()));
}

function isMissingColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const msg = String(error.message || '').toLowerCase();
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    msg.includes('schema cache') ||
    (msg.includes('column') && msg.includes('does not exist'))
  );
}

export function mapDbPostTypeToFrontend(raw?: string | null): 'regular' | 'demand' | 'sale' | 'story' | 'offer_promo' {
  switch (String(raw || '').toLowerCase()) {
    case 'demand':
    case 'demand_post':
      return 'demand';
    case 'story':
      return 'story';
    case 'offer_promo':
      return 'offer_promo';
    case 'sale':
      return 'sale';
    default:
      return 'regular';
  }
}

export function mapFrontendPostTypeToDb(raw?: string | null): 'general' | 'story' | 'offer_promo' | 'demand_post' | 'reel' {
  switch (String(raw || '').toLowerCase()) {
    case 'demand':
    case 'demand_post':
      return 'demand_post';
    case 'story':
      return 'story';
    case 'offer_promo':
    case 'sale':
      return 'offer_promo';
    case 'reel':
      return 'reel';
    default:
      return 'general';
  }
}

export function computePostExpiresAt(postType?: string | null, baseTimeIso?: string): string | undefined {
  const baseMs = baseTimeIso ? Date.parse(baseTimeIso) : Date.now();
  const safeBaseMs = Number.isNaN(baseMs) ? Date.now() : baseMs;
  const normalized = String(postType || '').toLowerCase();
  if (normalized === 'story') {
    return new Date(safeBaseMs + 24 * 60 * 60 * 1000).toISOString();
  }
  if (normalized === 'demand' || normalized === 'demand_post') {
    return new Date(safeBaseMs + 48 * 60 * 60 * 1000).toISOString();
  }
  if (normalized === 'offer_promo' || normalized === 'sale') {
    return new Date(safeBaseMs + 72 * 60 * 60 * 1000).toISOString();
  }
  return undefined;
}

function formatRelativeTimestamp(rawDate?: string | null): string {
  if (!rawDate) return 'Just now';
  const parsed = Date.parse(rawDate);
  if (Number.isNaN(parsed)) return String(rawDate);
  const diffSeconds = Math.max(0, Math.floor((Date.now() - parsed) / 1000));
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(parsed).toLocaleDateString();
}

export function mapDbFeedPostRow(row: Record<string, any>) {
  const author = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles || row.author;
  const product = Array.isArray(row.products) ? row.products[0] : row.products || row.tagged_product;
  const productStore = product
    ? Array.isArray(product.stores)
      ? product.stores[0]
      : product.stores || product.store
    : null;

  const createdAt = String(row.created_at || new Date().toISOString());
  const postType = mapDbPostTypeToFrontend(row.post_type || row.postType);
  const expiresAt = row.expires_at
    ? String(row.expires_at)
    : computePostExpiresAt(postType, createdAt);

  return {
    id: String(row.id),
    authorId: String(author?.auth_uid || row.author_id || 'paikarmart_member'),
    authorName: String(author?.name || author?.full_name || row.author_name || 'PaikarMart Member'),
    authorHandle: author?.handle ? String(author.handle) : undefined,
    authorAvatar:
      isSafeMediaUrl(author?.avatar_url) ||
      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=150&h=150&q=80',
    authorVerified: Boolean(author?.is_verified),
    timestamp: formatRelativeTimestamp(createdAt),
    createdAt,
    ...(expiresAt ? { expiresAt } : {}),
    ...(row.title ? { title: String(row.title) } : {}),
    ...(row.summary ? { summary: String(row.summary) } : {}),
    content: String(row.content || ''),
    mediaUrl: isSafeMediaUrl(row.media_url) || undefined,
    postType,
    citizenCategory: (row.citizen_category || 'general') as
      | 'general'
      | 'homemade'
      | 'bid'
      | 'property_rent'
      | 'used_goods',
    aiSafetyVerified: String(row.ai_safety_status || 'safe') !== 'high_risk_flagged',
    aiRiskAssessment: (row.ai_safety_status === 'high_risk_flagged' || row.ai_safety_status === 'low_risk'
      ? row.ai_safety_status
      : 'safe') as 'safe' | 'low_risk' | 'high_risk_flagged',
    taggedProduct: product
      ? {
          id: String(product.id),
          title: String(product.title || 'Featured Product'),
          price: Number(product.price ?? 0),
          image:
            isSafeMediaUrl(product.image_url) ||
            'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=600&q=80',
          category: String(product.category || 'retail'),
          storeName: String(productStore?.store_name || 'PaikarMart Store'),
          storeHandle: productStore?.handle ? String(productStore.handle) : undefined,
          type: (product.type || 'retail') as 'retail' | 'wholesale' | 'food' | 'service' | 'rides' | 'grocery',
        }
      : undefined,
    reactionsCount: {
      like: Number(row.likes_count ?? 0),
      love: 0,
      care: 0,
    },
    sharesCount: Number(row.shares_count ?? 0),
    comments: [],
    isSponsored: Boolean(row.is_sponsored),
    adNetwork: row.ad_network || undefined,
  };
}

export async function checkDatabaseConnection(): Promise<string> {
  const client = supabaseAdmin || supabase;
  if (!client) {
    return 'Supabase PostgreSQL (In-Memory Fallback Mode)';
  }
  try {
    const { error } = await client.from('master_products').select('id').limit(1);
    if (!error) {
      return 'Supabase PostgreSQL (Live & Connected)';
    }
    const { error: prodErr } = await client.from('products').select('id').limit(1);
    if (!prodErr) {
      return 'Supabase PostgreSQL (Connected · Legacy products table active; run supabase/schema.sql for 1:N master catalog)';
    }
    return `Supabase Connected (Table Notice: ${error.message})`;
  } catch (err: any) {
    return `Supabase Connection Error: ${err.message}`;
  }
}

const FEED_JOIN_SELECT = `
  *,
  profiles:author_id (*),
  products:tagged_product_id (
    id,
    title,
    price,
    image_url,
    category,
    type,
    stores:store_id (
      store_name,
      handle
    )
  )
`;

async function hydrateAuthorsFromPublicView(
  client: NonNullable<typeof supabase>,
  rows: any[]
): Promise<Map<string, any>> {
  const authorIds = Array.from(new Set(rows.map((r) => r.author_id).filter(isUuidString)));
  const profileMap = new Map<string, any>();
  if (authorIds.length === 0) return profileMap;

  const { data: privProfiles } = await client
    .from('profiles')
    .select('*')
    .in('id', authorIds);
  for (const prof of privProfiles || []) {
    profileMap.set(String(prof.id), prof);
  }

  let missingIds = authorIds.filter((id) => !profileMap.has(id));
  if (missingIds.length > 0) {
    const { data: publicProfiles } = await client
      .from('public_handle_profiles')
      .select('id, name, handle, avatar_url, is_verified')
      .in('id', missingIds);
    for (const pub of publicProfiles || []) {
      profileMap.set(String(pub.id), pub);
    }
  }

  missingIds = authorIds.filter((id) => !profileMap.has(id));
  if (missingIds.length > 0) {
    const { data: ownerStores } = await client
      .from('stores')
      .select('owner_id, store_name, handle, banner_url, is_verified')
      .in('owner_id', missingIds);
    for (const st of ownerStores || []) {
      if (st.owner_id && !profileMap.has(String(st.owner_id))) {
        profileMap.set(String(st.owner_id), {
          id: st.owner_id,
          name: st.store_name,
          handle: st.handle,
          avatar_url: st.banner_url,
          is_verified: st.is_verified,
        });
      }
    }
  }

  return profileMap;
}

async function hydrateFeedRowsFallback(client: NonNullable<typeof supabase>, rows: any[]) {
  const productIds = Array.from(new Set(rows.map((r) => r.tagged_product_id).filter(isUuidString)));

  const [profileMap, productsRes] = await Promise.all([
    hydrateAuthorsFromPublicView(client, rows),
    productIds.length > 0
      ? client
          .from('products')
          .select('id, title, price, image_url, category, type, store_id')
          .in('id', productIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const productList = productsRes.data || [];
  const storeIds = Array.from(new Set(productList.map((p: any) => p.store_id).filter(isUuidString)));
  const storeMap = new Map<string, any>();
  if (storeIds.length > 0) {
    const storesRes = await client.from('stores').select('id, store_name, handle').in('id', storeIds);
    for (const store of storesRes.data || []) {
      storeMap.set(String(store.id), store);
    }
  }

  const productMap = new Map<string, any>();
  for (const prod of productList) {
    productMap.set(String(prod.id), {
      ...prod,
      stores: storeMap.get(String(prod.store_id)) || null,
    });
  }

  return rows.map((row) =>
    mapDbFeedPostRow({
      ...row,
      profiles: profileMap.get(String(row.author_id)) || null,
      products: productMap.get(String(row.tagged_product_id)) || null,
    })
  );
}

function hasEmbeddedAuthor(profilesField: any): boolean {
  if (Array.isArray(profilesField)) {
    return profilesField.length > 0 && Boolean(profilesField[0]?.name || profilesField[0]?.full_name);
  }
  return Boolean(profilesField && (profilesField.name || profilesField.full_name));
}

export async function getStoredFeedPosts(fallbackPosts: any[]) {
  const client = supabaseAdmin || supabase;
  if (client) {
    try {
      const nowIso = new Date().toISOString();
      let { data, error } = await client
        .from('social_posts')
        .select(FEED_JOIN_SELECT)
        .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
        .order('created_at', { ascending: false })
        .limit(30);

      if (error && isMissingColumnError(error)) {
        ({ data, error } = await client
          .from('social_posts')
          .select(FEED_JOIN_SELECT)
          .order('created_at', { ascending: false })
          .limit(30));
      }

      if (!error && Array.isArray(data) && data.length > 0) {
        const needsAuthorHydration = data.some((row: any) => !hasEmbeddedAuthor(row.profiles));
        if (!needsAuthorHydration) {
          return data.map(mapDbFeedPostRow);
        }
        const authorMap = await hydrateAuthorsFromPublicView(client, data);
        return data.map((row: any) =>
          mapDbFeedPostRow({
            ...row,
            profiles: hasEmbeddedAuthor(row.profiles)
              ? row.profiles
              : authorMap.get(String(row.author_id)) || null,
          })
        );
      }

      if (error) {
        // Fallback when PostgREST embedded relation cache is unavailable
        const plainRes = await client
          .from('social_posts')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(30);
        if (!plainRes.error && Array.isArray(plainRes.data) && plainRes.data.length > 0) {
          const activeRows = plainRes.data.filter((row: any) => {
            if (!row.expires_at) return true;
            const expMs = Date.parse(String(row.expires_at));
            return Number.isNaN(expMs) || expMs > Date.now();
          });
          if (activeRows.length > 0) {
            return await hydrateFeedRowsFallback(client, activeRows);
          }
        }
      }
    } catch (e) {
      console.warn('Supabase feed fetch fallback to memory:', e);
    }
  }
  return fallbackPosts;
}

export async function resolveProfileUuidByAuthUid(authUid?: string): Promise<string | null> {
  const client = supabaseAdmin || supabase;
  if (!client || !authUid) return null;
  try {
    const { data, error } = await client
      .from('profiles')
      .select('id')
      .eq('auth_uid', authUid)
      .maybeSingle();
    if (error) {
      console.warn('Supabase profile UUID lookup notice:', error.message);
      return null;
    }
    return data?.id || null;
  } catch {
    return null;
  }
}

export async function ensureProfileUuidForAuth(params: {
  authUid?: string;
  email?: string | null;
  emailVerified?: boolean;
  name?: string | null;
  avatar?: string | null;
  phone?: string | null;
}): Promise<string | null> {
  const client = supabaseAdmin || supabase;
  const authUid = String(params.authUid || '').trim();
  if (!client || !authUid) return null;

  const existingByUid = await resolveProfileUuidByAuthUid(authUid);
  if (existingByUid) return existingByUid;

  const cleanEmail = String(params.email || '').trim().toLowerCase();
  if (cleanEmail && params.emailVerified === true) {
    try {
      const { data: byEmail } = await client
        .from('profiles')
        .select('id')
        .ilike('email', cleanEmail)
        .maybeSingle();
      if (byEmail?.id) {
        await client.from('profiles').update({ auth_uid: authUid }).eq('id', byEmail.id);
        return String(byEmail.id);
      }
    } catch {
      // Continue to auto-provision minimal consumer profile
    }
  }

  try {
    const safeName = String(params.name || 'PaikarMart User').trim().slice(0, 100) || 'PaikarMart User';
    const rawSlug = (cleanEmail.includes('@') ? cleanEmail.split('@')[0] : authUid.slice(0, 10))
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32) || 'member';
    const handle = `@${rawSlug}_${authUid.slice(-4).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`;
    const syntheticEmail = `firebase_${authUid.slice(0, 16)}@paikarmart.local`;
    const fallbackEmail =
      cleanEmail && params.emailVerified === true ? cleanEmail : syntheticEmail;

    const baseRow = {
      auth_uid: authUid,
      email: fallbackEmail,
      name: safeName,
      handle,
      avatar_url: isSafeMediaUrl(params.avatar),
      phone: params.phone ? String(params.phone).slice(0, 32) : null,
      role: 'consumer',
      active_roles: ['consumer'],
      location: 'Dhaka, Bangladesh',
      trust_level: 1,
      wallet_balance: 0,
      reward_points: 0,
    };

    const { data: inserted, error } = await client
      .from('profiles')
      .insert(baseRow)
      .select('id')
      .single();

    if (!error && inserted?.id) {
      return String(inserted.id);
    }

    if (error?.code === '23505') {
      const byUidAfterConflict = await resolveProfileUuidByAuthUid(authUid);
      if (byUidAfterConflict) return byUidAfterConflict;
      if (fallbackEmail !== syntheticEmail) {
        const retry = await client
          .from('profiles')
          .insert({ ...baseRow, email: syntheticEmail })
          .select('id')
          .single();
        if (!retry.error && retry.data?.id) {
          return String(retry.data.id);
        }
      }
    }
  } catch (err: any) {
    console.warn('Supabase auto-profile provisioning notice:', err?.message || err);
  }

  return null;
}

export async function resolveOrderUuidByOrderKey(orderKey?: string): Promise<string | null> {
  const client = supabaseAdmin || supabase;
  if (!client || !orderKey) return null;
  const trimmed = orderKey.trim();
  if (!trimmed) return null;

  try {
    if (isUuidString(trimmed)) {
      const { data, error } = await client
        .from('orders')
        .select('id')
        .eq('id', trimmed)
        .maybeSingle();
      if (!error && data?.id) return data.id;
    }

    let { data, error } = await client
      .from('orders')
      .select('id')
      .eq('idempotency_key', trimmed)
      .maybeSingle();
    if (!error && data?.id) return data.id;
    if (error) {
      console.warn('Supabase order idempotency lookup notice:', error.message);
      return null;
    }

    ({ data, error } = await client
      .from('orders')
      .select('id')
      .eq('public_order_id', trimmed)
      .maybeSingle());
    if (error) {
      console.warn('Supabase public order ID lookup notice:', error.message);
      return null;
    }
    if (data?.id) return data.id;
  } catch (err: any) {
    console.warn('Supabase order UUID lookup notice:', err?.message || err);
  }
  return null;
}

export async function insertStoredPost(post: {
  authorId?: string;
  authorEmail?: string;
  authorEmailVerified?: boolean;
  authorName?: string;
  authorAvatar?: string;
  title?: string;
  summary?: string;
  content: string;
  mediaUrl?: string;
  fileAssetId?: string;
  taggedProductId?: string;
  postType?: string;
  expiresAt?: string;
  citizenCategory?: string;
  aiSafetyStatus?: string;
}) {
  const client = supabaseAdmin || supabase;
  if (!client) return null;
  try {
    const authorUuid = await ensureProfileUuidForAuth({
      authUid: post.authorId,
      email: post.authorEmail,
      emailVerified: Boolean(post.authorEmailVerified),
      name: post.authorName,
      avatar: post.authorAvatar,
    });
    if (!authorUuid) return null;

    const dbPostType = mapFrontendPostTypeToDb(post.postType);
    const expiresAt = post.expiresAt || computePostExpiresAt(post.postType);
    const validCitizenCategory = ['general', 'homemade', 'bid', 'property_rent', 'used_goods'].includes(
      String(post.citizenCategory || '')
    )
      ? String(post.citizenCategory)
      : 'general';
    const validSafetyStatus = ['safe', 'low_risk', 'high_risk_flagged', 'pending_human_review'].includes(
      String(post.aiSafetyStatus || '')
    )
      ? String(post.aiSafetyStatus)
      : 'safe';

    const fullPayload: Record<string, any> = {
      author_id: authorUuid,
      ...(post.title ? { title: post.title } : {}),
      ...(post.summary ? { summary: post.summary } : {}),
      content: post.content,
      media_url: isSafeMediaUrl(post.mediaUrl),
      file_asset_id: isUuidString(post.fileAssetId) ? post.fileAssetId : null,
      tagged_product_id: isUuidString(post.taggedProductId) ? post.taggedProductId : null,
      likes_count: 0,
      shares_count: 0,
      post_type: dbPostType,
      expires_at: expiresAt || null,
      citizen_category: validCitizenCategory,
      ai_safety_status: validSafetyStatus,
    };

    let { data, error } = await client
      .from('social_posts')
      .insert(fullPayload)
      .select(FEED_JOIN_SELECT)
      .single();

    if (error && isMissingColumnError(error)) {
      const legacyPayload = {
        author_id: authorUuid,
        content: post.content,
        media_url: isSafeMediaUrl(post.mediaUrl),
        tagged_product_id: isUuidString(post.taggedProductId) ? post.taggedProductId : null,
        likes_count: 0,
        shares_count: 0,
        citizen_category: validCitizenCategory,
        ai_safety_status: validSafetyStatus,
      };
      ({ data, error } = await client
        .from('social_posts')
        .insert(legacyPayload)
        .select(FEED_JOIN_SELECT)
        .single());
    }

    if (error) {
      console.warn('Supabase post insert notice:', error.message);
      return null;
    }

    if (data) {
      return mapDbFeedPostRow(data);
    }
  } catch (e) {
    console.warn('Supabase post insert fallback to memory:', e);
  }
  return null;
}

export async function updateStoredPostEngagement(
  postId: string,
  deltas: { likesDelta?: number; sharesDelta?: number }
): Promise<{ likesCount: number; sharesCount: number } | null> {
  const client = supabaseAdmin || supabase;
  if (!client || !isUuidString(postId)) return null;
  try {
    const { data: existing, error: readErr } = await client
      .from('social_posts')
      .select('id, likes_count, shares_count')
      .eq('id', postId)
      .maybeSingle();

    if (readErr || !existing) return null;

    const nextLikes = Math.max(0, Number(existing.likes_count ?? 0) + Number(deltas.likesDelta ?? 0));
    const nextShares = Math.max(0, Number(existing.shares_count ?? 0) + Number(deltas.sharesDelta ?? 0));

    const { error: updErr } = await client
      .from('social_posts')
      .update({
        likes_count: nextLikes,
        shares_count: nextShares,
      })
      .eq('id', postId);

    if (updErr) {
      console.warn('Supabase post engagement update notice:', updErr.message);
      return null;
    }

    return { likesCount: nextLikes, sharesCount: nextShares };
  } catch (e) {
    console.warn('Supabase post engagement update error:', e);
    return null;
  }
}

export function mapDbOrderRow(row: Record<string, any>, resolvedCustomerAuthUid?: string) {
  const status = String(row.status || 'confirmed') as 'confirmed' | 'preparing' | 'in_transit' | 'delivered';
  const stepMap: Record<string, number> = { confirmed: 1, preparing: 2, in_transit: 3, delivered: 4 };
  return {
    id: String(row.public_order_id || row.idempotency_key || row.id),
    dbUuid: String(row.id),
    idempotencyKey: row.idempotency_key ? String(row.idempotency_key) : undefined,
    customerProfileId: String(row.customer_id),
    customerId: resolvedCustomerAuthUid || String(row.customer_id),
    subtotal: Number(row.subtotal ?? 0),
    deliveryFee: Number(row.delivery_fee ?? 0),
    tax: Number(row.tax ?? 0),
    discount: Number(row.discount ?? 0),
    promoCode: row.promo_code ? String(row.promo_code) : undefined,
    promoOfferId: row.promo_offer_id ? String(row.promo_offer_id) : undefined,
    total: Number(row.total ?? 0),
    status,
    trackingStep: stepMap[status] || 1,
    deliveryAddress: String(row.delivery_address || 'Dhaka, Bangladesh'),
    paymentMethod: String(row.payment_method || 'Mobile Wallet'),
    estimatedArrival: '45 mins',
    items: Array.isArray(row.items) ? row.items : [],
    buyerName: row.buyer_name ? String(row.buyer_name) : undefined,
    buyerPhone: row.buyer_phone ? String(row.buyer_phone) : undefined,
    storeId: row.store_id ? String(row.store_id) : undefined,
    storeName: row.store_name ? String(row.store_name) : undefined,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || row.created_at || new Date().toISOString()),
  };
}

export async function getStoredOrders(fallbackOrders: any[], authUid?: string, isPrivileged = false) {
  if (!isPrivileged && !authUid) {
    return [];
  }
  const client = supabaseAdmin || supabase;
  if (client) {
    try {
      let query = client.from('orders').select('*').order('created_at', { ascending: false }).limit(100);
      if (!isPrivileged && authUid) {
        const profileUuid = await resolveProfileUuidByAuthUid(authUid);
        if (!profileUuid) return [];
        query = query.eq('customer_id', profileUuid);
      }
      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        return data.map((row) => mapDbOrderRow(row, !isPrivileged ? authUid : undefined));
      }
    } catch (e) {
      console.warn('Supabase orders fetch fallback to memory:', e);
    }
  }
  return fallbackOrders;
}

export async function findStoredOrderByIdOrKey(orderIdOrKey: string) {
  const client = supabaseAdmin || supabase;
  if (!client || !orderIdOrKey) return null;
  const trimmed = orderIdOrKey.trim();
  if (!trimmed) return null;
  try {
    let { data, error } = await (isUuidString(trimmed)
      ? client.from('orders').select('*').or(`id.eq.${trimmed},idempotency_key.eq.${trimmed}`).maybeSingle()
      : client.from('orders').select('*').eq('idempotency_key', trimmed).maybeSingle());
    if (!error && !data && !isUuidString(trimmed)) {
      ({ data, error } = await client.from('orders').select('*').eq('public_order_id', trimmed).maybeSingle());
    }
    if (error) {
      console.warn('Supabase single order lookup notice:', error.message);
      return null;
    }
    if (!error && data) {
      let customerAuthUid: string | undefined;
      if (data.customer_id) {
        const { data: prof } = await client
          .from('profiles')
          .select('auth_uid')
          .eq('id', data.customer_id)
          .maybeSingle();
        if (prof?.auth_uid) customerAuthUid = String(prof.auth_uid);
      }
      return mapDbOrderRow(data, customerAuthUid);
    }
  } catch (e) {
    console.warn('Supabase single order lookup notice:', e);
  }
  return null;
}

export async function updateStoredOrderStatus(orderIdOrKey: string, status: string, updatedAt: string): Promise<boolean> {
  const client = supabaseAdmin;
  if (!client || !orderIdOrKey) return false;
  try {
    const targetUuid = await resolveOrderUuidByOrderKey(orderIdOrKey);
    if (!targetUuid) return false;
    const { error } = await client
      .from('orders')
      .update({ status, updated_at: updatedAt })
      .eq('id', targetUuid);
    if (error) {
      console.warn('Supabase order status update notice:', error.message);
      return false;
    }
    return true;
  } catch (e) {
    console.warn('Supabase order status update error:', e);
    return false;
  }
}

export async function insertStoredOrder(order: any): Promise<boolean> {
  const client = supabaseAdmin || supabase;
  if (client) {
    try {
      const customerUuid = await ensureProfileUuidForAuth({
        authUid: order.customerId,
        email: order.customerEmail,
        emailVerified: Boolean(order.customerEmailVerified),
        name: order.buyerName,
        phone: order.buyerPhone,
      });
      if (!customerUuid) return false;
      const insertPayload: Record<string, any> = {
        public_order_id: order.id || null,
        idempotency_key: order.idempotencyKey || null,
        customer_id: customerUuid,
        subtotal: order.subtotal || 0,
        delivery_fee: order.deliveryFee || 0,
        tax: order.tax || 0,
        discount: order.discount || 0,
        promo_code: order.promoCode || null,
        promo_offer_id: isUuidString(order.promoOfferId) ? order.promoOfferId : null,
        total: order.total || 0,
        status: order.status || 'confirmed',
        delivery_address: order.deliveryAddress || 'Standard Delivery',
        payment_method: order.paymentMethod || 'Cash On Delivery',
        items: order.items || [],
        buyer_name: order.buyerName || null,
        buyer_phone: order.buyerPhone || null,
        store_id: isUuidString(order.storeId) ? order.storeId : null,
        store_name: order.storeName || null,
        updated_at: order.updatedAt || new Date().toISOString(),
      };
      let { error } = await client.from('orders').insert(insertPayload);
      if (error && isMissingColumnError(error)) {
        delete insertPayload.promo_offer_id;
        const retry = await client.from('orders').insert(insertPayload);
        error = retry.error;
      }
      if (error) {
        console.warn('Supabase order insert notice:', error.message);
        return false;
      }
      return true;
    } catch (e) {
      console.warn('Supabase order insert fallback to memory:', e);
    }
  }
  return false;
}

export async function upsertStoredShipmentWaybill(shipment: {
  orderId: string;
  trackingNumber: string;
  courierPartner: string;
  status: string;
  deliveryOtp: string;
  assignedCourierProfileId?: string;
  pickupLocation: string;
  dropLocation: string;
  shippingFee: number;
  checkpoints: any[];
  podReceipt?: { verifiedAt?: string };
  updatedAt?: string;
}): Promise<boolean> {
  if (!supabaseAdmin) return false;
  try {
    const orderUuid = await resolveOrderUuidByOrderKey(shipment.orderId);
    if (!orderUuid) return false;

    const waybill = {
      order_id: orderUuid,
      tracking_number: shipment.trackingNumber,
      courier_partner: shipment.courierPartner,
      status: shipment.status,
      delivery_otp: shipment.deliveryOtp,
      ...(shipment.assignedCourierProfileId
        ? { assigned_courier_profile_id: shipment.assignedCourierProfileId }
        : {}),
      pickup_location: shipment.pickupLocation,
      drop_location: shipment.dropLocation,
      shipping_fee_bdt: Number(shipment.shippingFee || 60),
      pod_verified_at: shipment.podReceipt?.verifiedAt || null,
      checkpoints: shipment.checkpoints || [],
      updated_at: shipment.updatedAt || new Date().toISOString(),
    };
    const { error } = await supabaseAdmin
      .from('shipment_waybills')
      .upsert(waybill, { onConflict: 'order_id' });
    if (error) {
      console.warn('Supabase waybill upsert notice:', error.message);
      return false;
    }
    return true;
  } catch (err: any) {
    console.warn('Supabase waybill upsert fallback to memory:', err?.message || err);
    return false;
  }
}

export type ShipmentAuthorizationLookup =
  | {
      status: 'ok';
      orderOwnerProfileId: string;
      assignedCourierProfileId?: string;
      hasStoredShipment: boolean;
    }
  | { status: 'not-found' }
  | { status: 'unavailable' };

export async function getStoredShipmentAuthorization(
  orderKey: string
): Promise<ShipmentAuthorizationLookup> {
  if (!supabaseAdmin || !orderKey.trim()) {
    return { status: 'unavailable' };
  }

  try {
    const cleanKey = orderKey.trim();
    let order: { id: string; customer_id: string } | null = null;

    if (isUuidString(cleanKey)) {
      const { data, error } = await supabaseAdmin
        .from('orders')
        .select('id, customer_id')
        .eq('id', cleanKey)
        .maybeSingle();
      if (error) {
        console.warn('Supabase shipment owner lookup notice:', error.message);
        return { status: 'unavailable' };
      }
      order = data;
    }

    if (!order) {
      let { data, error } = await supabaseAdmin
        .from('orders')
        .select('id, customer_id')
        .eq('idempotency_key', cleanKey)
        .maybeSingle();
      if (error) {
        console.warn('Supabase shipment owner lookup notice:', error.message);
        return { status: 'unavailable' };
      }
      order = data;
    }

    if (!order) {
      const { data, error } = await supabaseAdmin
        .from('orders')
        .select('id, customer_id')
        .eq('public_order_id', cleanKey)
        .maybeSingle();
      if (error) {
        console.warn('Supabase shipment owner lookup notice:', error.message);
        return { status: 'unavailable' };
      }
      order = data;
    }

    if (!order?.id || !order.customer_id) return { status: 'not-found' };

    const { data: shipment, error: shipmentError } = await supabaseAdmin
      .from('shipment_waybills')
      .select('assigned_courier_profile_id')
      .eq('order_id', order.id)
      .maybeSingle();
    if (shipmentError) {
      console.warn('Supabase assigned courier lookup notice:', shipmentError.message);
      return { status: 'unavailable' };
    }

    return {
      status: 'ok',
      orderOwnerProfileId: String(order.customer_id),
      assignedCourierProfileId: shipment?.assigned_courier_profile_id
        ? String(shipment.assigned_courier_profile_id)
        : undefined,
      hasStoredShipment: Boolean(shipment)
    };
  } catch (error) {
    console.warn('Supabase shipment authorization lookup unavailable:', error);
    return { status: 'unavailable' };
  }
}

export type CourierProfileLookup =
  | { status: 'ok'; profileId: string }
  | { status: 'not-found' }
  | { status: 'unavailable' };

export async function resolveCourierProfileIdByAuthUid(
  authUid: string
): Promise<CourierProfileLookup> {
  if (!supabaseAdmin || !authUid.trim()) {
    return { status: 'unavailable' };
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('id, role, active_roles')
      .eq('auth_uid', authUid)
      .maybeSingle();
    if (error) {
      console.warn('Supabase courier profile lookup notice:', error.message);
      return { status: 'unavailable' };
    }
    if (!data?.id) return { status: 'not-found' };

    const roles = [
      ...(data.role ? [String(data.role)] : []),
      ...(Array.isArray(data.active_roles) ? data.active_roles.map(String) : [])
    ];
    if (!roles.some((role) => role === 'driver' || role === 'logistics')) {
      return { status: 'not-found' };
    }

    return { status: 'ok', profileId: String(data.id) };
  } catch (error) {
    console.warn('Supabase courier profile lookup unavailable:', error);
    return { status: 'unavailable' };
  }
}

export async function findStoredShipmentWaybill(key: string): Promise<any | null> {
  const client = supabaseAdmin || supabase;
  if (!client || !key) return null;
  try {
    const cleanKey = key.trim();
    const { data: byTracking, error: trackingErr } = await client
      .from('shipment_waybills')
      .select('*')
      .ilike('tracking_number', cleanKey)
      .maybeSingle();

    if (!trackingErr && byTracking) {
      return byTracking;
    }

    const orderUuid = await resolveOrderUuidByOrderKey(cleanKey);
    if (!orderUuid) return null;

    const { data: byOrder, error: orderErr } = await client
      .from('shipment_waybills')
      .select('*')
      .eq('order_id', orderUuid)
      .maybeSingle();

    if (!orderErr && byOrder) {
      return byOrder;
    }
  } catch (err: any) {
    console.warn('Supabase waybill lookup notice:', err?.message || err);
  }
  return null;
}

export async function listStoredShipmentWaybills(): Promise<any[]> {
  const client = supabaseAdmin || supabase;
  if (!client) return [];
  try {
    const { data, error } = await client
      .from('shipment_waybills')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(50);
    if (!error && Array.isArray(data)) {
      return data;
    }
  } catch (err: any) {
    console.warn('Supabase waybill list notice:', err?.message || err);
  }
  return [];
}
