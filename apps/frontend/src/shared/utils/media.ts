export const DEFAULT_AVATAR_URL =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=256&h=256&q=80';

export const DEFAULT_PRODUCT_IMAGE_URL =
  '/assets/images/paikarmart_fresh_grocery_1794489814176.jpg';

const SAFE_MEDIA_URL_PATTERN =
  /^(https?:\/\/[^\s"'<>]+|\/assets\/[^\s"'<>]+|blob:[^\s"'<>]+|data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+)$/i;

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
