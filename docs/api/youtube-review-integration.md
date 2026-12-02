# YouTube Review Video & External Video Integration

## 1. Security & Policy Guarantees

PaikarMart supports sharing official YouTube review videos and video links (`youtube_review`, `youtube_video`) inside the Universal Composer with strict safeguards:

1. **Zero SSRF Host Allowlist** (`parseAndValidateYouTubeUrl` in `packages/shared/src/contentPublishing.ts`):
   - Only HTTP/HTTPS URLs from `youtube.com`, `www.youtube.com`, `m.youtube.com`, `music.youtube.com`, `youtu.be`, `youtube-nocookie.com`, and `www.youtube-nocookie.com` are accepted.
   - Supported path formats: `/watch?v=<11-char-id>`, `youtu.be/<11-char-id>`, `/shorts/<11-char-id>`, `/embed/<11-char-id>`, `/live/<11-char-id>`.
   - All non-YouTube domains, IP addresses, non-HTTP schemes (`javascript:`, `file:`), and malformed IDs are rejected with HTTP `400`.
   - `youtubeService.ts` never fetches the raw user URL directly; it constructs `https://www.youtube.com/oembed?url=${encodeURIComponent(parsed.canonicalUrl)}&format=json` using the normalized canonical URL.
2. **No Unauthorized Downloading or Rehosting**: PaikarMart never downloads, scrapes, or re-streams YouTube media files.
3. **Official Privacy-Enhanced Embeds**: Playback uses `https://www.youtube-nocookie.com/embed/<videoId>?rel=0` inside `YouTubeEmbedPlayer.tsx`, with an automatic fallback link (`Watch on YouTube`) whenever embeds are unavailable or blocked.

---

## 2. Backend Endpoints (`apps/backend/modules/youtube/youtubeRoutes.ts`)

### `POST /api/youtube/validate`
Validates a YouTube URL format and extracts normalized identifiers.
- **Request**: `{ "url": "https://youtu.be/dQw4w9WgXcQ" }`
- **Response (`200`)**:
  ```json
  {
    "success": true,
    "valid": true,
    "videoId": "dQw4w9WgXcQ",
    "isShort": false,
    "canonicalUrl": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    "embedUrl": "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0",
    "thumbnailUrl": "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"
  }
  ```

### `POST /api/youtube/preview`
Fetches official YouTube oEmbed preview metadata (`title`, `authorName`, `authorUrl`, `thumbnailUrl`) with a 3.5s timeout and graceful fallback (`oEmbedResolved: false`) if network oEmbed lookup fails.
- **Request**: `{ "url": "...", "taggedProductId": "optional-product-id" }`
- **Verified Purchase Check**: If authenticated and `taggedProductId` is supplied, the server queries `verifyUserPurchasedProduct` against authoritative order records (`contentRepository.ts`). Client-supplied `verifiedPurchase` flags are ignored during `POST /api/content`.

---

## 3. UI Presentation & Honest Analytics

- **Composer UX**: `DynamicContentFormFields.tsx` validates YouTube links via `POST /api/youtube/preview`, shows thumbnail + video title + channel attribution, and lets the user write their own review commentary and optionally tag a PaikarMart product (`taggedProductId`).
- **Feed Playback (`YouTubeEmbedPlayer.tsx`)**:
  - Renders the thumbnail card, play button, `YouTube` badge, optional `Verified Purchase` badge (only when `verifiedPurchase === true` from backend orders), and optional linked product chip.
  - Clicking Play switches to the `youtube-nocookie.com` iframe and sends `youtube_embed_play` to `POST /api/content/:id/analytics`.
  - Clicking the external attribution link sends `youtube_external_click`.
  - Clicking the tagged product sends `product_click` and navigates to `/hub/marketplace/product/:id`.
- **Analytics Separation**: YouTube embed/external interactions are tracked separately from native PaikarMart video views and are never presented as native view counts or YouTube platform view totals.
