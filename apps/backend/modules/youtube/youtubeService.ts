import {
  parseAndValidateYouTubeUrl,
  type ParsedYouTubeUrl,
} from '../../../../packages/shared/src/contentPublishing.js';

export interface YouTubeMetadataPreview {
  valid: boolean;
  error?: string;
  videoId?: string;
  canonicalUrl?: string;
  embedUrl?: string;
  thumbnailUrl?: string;
  isShort?: boolean;
  title?: string;
  authorName?: string;
  authorUrl?: string;
  oEmbedResolved?: boolean;
}

export async function fetchYouTubeOEmbedPreview(
  rawUrl: unknown,
  fetchFn: typeof fetch = fetch
): Promise<YouTubeMetadataPreview> {
  const parsed: ParsedYouTubeUrl = parseAndValidateYouTubeUrl(rawUrl);
  if (!parsed.valid || !parsed.videoId || !parsed.canonicalUrl) {
    return {
      valid: false,
      error: parsed.error || 'Invalid YouTube URL.',
    };
  }

  // Strictly construct canonical YouTube oEmbed endpoint from validated canonicalUrl — never fetch user-supplied arbitrary URLs (zero SSRF).
  const oEmbedEndpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(
    parsed.canonicalUrl
  )}&format=json`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const response = await fetchFn(oEmbedEndpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        valid: true,
        videoId: parsed.videoId,
        canonicalUrl: parsed.canonicalUrl,
        embedUrl: parsed.embedUrl,
        thumbnailUrl: parsed.thumbnailUrl,
        isShort: parsed.isShort,
        oEmbedResolved: false,
      };
    }

    const payload = (await response.json().catch(() => null)) as {
      title?: string;
      author_name?: string;
      author_url?: string;
      thumbnail_url?: string;
    } | null;

    return {
      valid: true,
      videoId: parsed.videoId,
      canonicalUrl: parsed.canonicalUrl,
      embedUrl: parsed.embedUrl,
      thumbnailUrl:
        typeof payload?.thumbnail_url === 'string' && payload.thumbnail_url.startsWith('https://')
          ? payload.thumbnail_url
          : parsed.thumbnailUrl,
      isShort: parsed.isShort,
      title: typeof payload?.title === 'string' ? payload.title.slice(0, 180) : undefined,
      authorName:
        typeof payload?.author_name === 'string' ? payload.author_name.slice(0, 120) : undefined,
      authorUrl:
        typeof payload?.author_url === 'string' && payload.author_url.startsWith('https://')
          ? payload.author_url.slice(0, 240)
          : undefined,
      oEmbedResolved: Boolean(payload?.title),
    };
  } catch {
    return {
      valid: true,
      videoId: parsed.videoId,
      canonicalUrl: parsed.canonicalUrl,
      embedUrl: parsed.embedUrl,
      thumbnailUrl: parsed.thumbnailUrl,
      isShort: parsed.isShort,
      oEmbedResolved: false,
    };
  } finally {
    clearTimeout(timer);
  }
}
