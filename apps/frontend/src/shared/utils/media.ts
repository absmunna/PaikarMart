export const DEFAULT_AVATAR_URL =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=256&h=256&q=80';

export const DEFAULT_PRODUCT_IMAGE_URL =
  '/assets/images/paikarmart_fresh_grocery_1794489814176.jpg';

const SAFE_MEDIA_URL_PATTERN =
  /^(https?:\/\/[^\s"'<>]+|\/assets\/[^\s"'<>]+|blob:[^\s"'<>]+|data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+)$/i;

const SAFE_VIDEO_URL_PATTERN =
  /^(https?:\/\/[^\s"'<>]+|\/assets\/[^\s"'<>]+|blob:[^\s"'<>]+|data:video\/(mp4|webm|ogg);base64,[a-z0-9+/=]+)$/i;

/**
 * Ensures an empty string ("") or unsafe protocol (javascript:, data:text/html, vbscript:)
 * is never passed to a DOM `src` attribute.
 */
export function safeMediaSrc(
  value?: string | null,
  fallback: string = DEFAULT_PRODUCT_IMAGE_URL
): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length > 0 && SAFE_MEDIA_URL_PATTERN.test(trimmed)) {
      return trimmed;
    }
  }
  return fallback;
}

export function safeVideoSrc(value?: string | null): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || !SAFE_VIDEO_URL_PATTERN.test(trimmed)) return undefined;
  return trimmed;
}

/**
 * Strictly validates external link hrefs to http:// or https://.
 */
export function safeExternalHref(value?: string | null): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || /[\s\u0000-\u001f]/.test(trimmed)) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/**
 * Validates hrefs for media preview/download links (https/http/blob//assets/safe base64 image).
 */
export function safeMediaHref(value?: string | null): string | undefined {
  const external = safeExternalHref(value);
  if (external) return external;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (SAFE_MEDIA_URL_PATTERN.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

/**
 * Sanitizes phone numbers before constructing a tel: URI.
 */
export function safeTelHref(phone?: string | null): string | undefined {
  if (typeof phone !== 'string') return undefined;
  const compact = phone.trim().replace(/[\s\-().]/g, '');
  if (!/^\+?[0-9]{3,20}$/.test(compact)) return undefined;
  return `tel:${compact}`;
}
