import crypto from 'crypto';
import { supabaseAdmin } from '../config/supabaseAdmin.js';

export const PUBLIC_MEDIA_BUCKET = 'paikarmart-avatars';
export const PRIVATE_ASSETS_BUCKET = 'paikarmart-kyc-docs';

export function isSafeMediaUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 512) return null;
  if (trimmed.startsWith('/assets/')) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return trimmed;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function verifyFileMagicBytes(buffer: Buffer | Uint8Array, mimeType: string): boolean {
  const bytes = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (bytes.byteLength < 4) return false;
  const normalized = String(mimeType || '').trim().toLowerCase();

  if (normalized === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (normalized === 'image/png') {
    return (
      bytes.byteLength >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (normalized === 'image/gif') {
    const header = bytes.subarray(0, 6).toString('ascii');
    return header === 'GIF87a' || header === 'GIF89a';
  }
  if (normalized === 'image/webp') {
    return (
      bytes.byteLength >= 12 &&
      bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
      bytes.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (normalized === 'application/pdf') {
    return bytes.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  return true;
}

export function sanitizeStorageFilename(originalName: string): string {
  const cleaned = String(originalName || 'file.bin')
    .replace(/[/\\?%*:|"<>]/g, '-')
    .replace(/\0/g, '')
    .replace(/\.\.+/g, '.')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^[._-]+/, '');
  return cleaned.slice(-80) || `asset_${Date.now()}.bin`;
}

export async function ensureStorageBucket(
  bucketId: string,
  isPublic: boolean,
  maxBytes: number,
  allowedMimeTypes: string[]
): Promise<boolean> {
  if (!supabaseAdmin) return false;
  try {
    const { data: existing, error: getError } = await supabaseAdmin.storage.getBucket(bucketId);
    if (existing && !getError) return true;

    const { error: createError } = await supabaseAdmin.storage.createBucket(bucketId, {
      public: isPublic,
      fileSizeLimit: maxBytes,
      allowedMimeTypes,
    });
    if (!createError) return true;
    return String(createError.message || '').toLowerCase().includes('already exists');
  } catch {
    return false;
  }
}

/**
 * Upload a file buffer to Supabase Storage (Free Tier).
 * Private buckets return a short-lived signed URL rather than an exposed public URL.
 */
export async function uploadToStorage(
  buffer: Buffer | Uint8Array,
  storagePath: string,
  mimeType: string,
  bucket: string = PRIVATE_ASSETS_BUCKET
): Promise<string> {
  if (!supabaseAdmin) {
    return `local-fallback://${bucket}/${storagePath}`;
  }

  const isPrivateBucket = bucket === PRIVATE_ASSETS_BUCKET;
  await ensureStorageBucket(bucket, !isPrivateBucket, 6 * 1024 * 1024, [
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ]);

  const { data, error } = await supabaseAdmin.storage
    .from(bucket)
    .upload(storagePath, buffer, { contentType: mimeType, upsert: false });

  if (error) {
    throw new Error('Failed to upload file to storage.');
  }

  if (isPrivateBucket) {
    const { data: signedData, error: signedErr } = await supabaseAdmin.storage
      .from(bucket)
      .createSignedUrl(data.path, 900);
    if (signedErr || !signedData?.signedUrl) {
      throw new Error('Failed to generate signed document URL.');
    }
    return signedData.signedUrl;
  }

  const { data: publicData } = supabaseAdmin.storage
    .from(bucket)
    .getPublicUrl(data.path);

  return publicData.publicUrl;
}

export interface StoredFileDescriptor {
  bucket: string;
  storagePath: string;
  publicUrl: string | null;
  isPrivate: boolean;
  mimeType: string;
  sizeBytes: number;
  originalName: string;
}

export async function uploadPublicImageBuffer(params: {
  buffer: Buffer;
  mimeType: string;
  originalName: string;
  ownerUid: string;
  purpose: string;
}): Promise<StoredFileDescriptor> {
  const safeName = sanitizeStorageFilename(params.originalName);
  const safePurpose = params.purpose.replace(/[^a-z0-9_-]/gi, '').toLowerCase() || 'images';
  const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const storagePath = `users/${params.ownerUid}/${safePurpose}/${uniqueSuffix}-${safeName}`;

  if (!supabaseAdmin) {
    return {
      bucket: PUBLIC_MEDIA_BUCKET,
      storagePath,
      publicUrl: `local-fallback://${PUBLIC_MEDIA_BUCKET}/${storagePath}`,
      isPrivate: false,
      mimeType: params.mimeType,
      sizeBytes: params.buffer.byteLength,
      originalName: safeName,
    };
  }

  await ensureStorageBucket(PUBLIC_MEDIA_BUCKET, true, 5 * 1024 * 1024, [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
  ]);

  const { data, error } = await supabaseAdmin.storage
    .from(PUBLIC_MEDIA_BUCKET)
    .upload(storagePath, params.buffer, {
      contentType: params.mimeType,
      upsert: false,
    });

  if (error || !data) {
    throw new Error(`Storage image upload failed: ${error?.message || 'Unknown error'}`);
  }

  const { data: publicData } = supabaseAdmin.storage
    .from(PUBLIC_MEDIA_BUCKET)
    .getPublicUrl(data.path);

  return {
    bucket: PUBLIC_MEDIA_BUCKET,
    storagePath: data.path,
    publicUrl: publicData.publicUrl,
    isPrivate: false,
    mimeType: params.mimeType,
    sizeBytes: params.buffer.byteLength,
    originalName: safeName,
  };
}

export async function uploadPrivateDigitalBuffer(params: {
  buffer: Buffer;
  mimeType: string;
  originalName: string;
  ownerUid: string;
}): Promise<StoredFileDescriptor> {
  const safeName = sanitizeStorageFilename(params.originalName);
  const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
  const storagePath = `users/${params.ownerUid}/digital/${uniqueSuffix}-${safeName}`;

  if (!supabaseAdmin) {
    return {
      bucket: PRIVATE_ASSETS_BUCKET,
      storagePath,
      publicUrl: null,
      isPrivate: true,
      mimeType: params.mimeType,
      sizeBytes: params.buffer.byteLength,
      originalName: safeName,
    };
  }

  await ensureStorageBucket(PRIVATE_ASSETS_BUCKET, false, 15 * 1024 * 1024, [
    'application/pdf',
    'application/zip',
    'application/x-zip-compressed',
    'application/epub+zip',
    'audio/mpeg',
    'video/mp4',
    'text/plain',
    'image/jpeg',
    'image/png',
    'image/webp',
  ]);

  const { data, error } = await supabaseAdmin.storage
    .from(PRIVATE_ASSETS_BUCKET)
    .upload(storagePath, params.buffer, {
      contentType: params.mimeType,
      upsert: false,
    });

  if (error || !data) {
    throw new Error(`Private digital upload failed: ${error?.message || 'Unknown error'}`);
  }

  return {
    bucket: PRIVATE_ASSETS_BUCKET,
    storagePath: data.path,
    publicUrl: null,
    isPrivate: true,
    mimeType: params.mimeType,
    sizeBytes: params.buffer.byteLength,
    originalName: safeName,
  };
}

export async function createSignedAssetUrl(
  bucket: string,
  storagePath: string,
  expiresInSeconds = 900
): Promise<{ signedUrl: string; expiresIn: number; expiresAt: string }> {
  const safeExpiry = Math.min(3600, Math.max(60, Math.floor(expiresInSeconds || 900)));
  const expiresAt = new Date(Date.now() + safeExpiry * 1000).toISOString();

  if (!supabaseAdmin) {
    const token = crypto.randomBytes(12).toString('hex');
    return {
      signedUrl: `local-signed://${bucket}/${storagePath}?token=${token}&expires=${safeExpiry}`,
      expiresIn: safeExpiry,
      expiresAt,
    };
  }

  const { data, error } = await supabaseAdmin.storage
    .from(bucket)
    .createSignedUrl(storagePath, safeExpiry);

  if (error || !data?.signedUrl) {
    throw new Error(`Failed to generate signed URL: ${error?.message || 'Unknown error'}`);
  }

  return {
    signedUrl: data.signedUrl,
    expiresIn: safeExpiry,
    expiresAt,
  };
}

export async function deleteFromStorage(bucket: string, storagePath: string): Promise<boolean> {
  if (!supabaseAdmin) return true;
  const { error } = await supabaseAdmin.storage.from(bucket).remove([storagePath]);
  return !error;
}
