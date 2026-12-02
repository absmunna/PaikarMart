import React, { useState } from 'react';
import { Play, ExternalLink, ShieldCheck, Tag, AlertCircle } from 'lucide-react';
import { parseAndValidateYouTubeUrl } from '@paikarmart/shared';
import { recordContentAnalyticsApi } from '../services/contentPublishingApiClient';

interface YouTubeEmbedPlayerProps {
  contentId?: string;
  url?: string;
  videoId?: string;
  title?: string;
  authorName?: string;
  thumbnailUrl?: string;
  verifiedPurchase?: boolean;
  taggedProductId?: string;
  taggedProductName?: string;
  onSelectProduct?: (productId: string) => void;
  className?: string;
}

export const YouTubeEmbedPlayer: React.FC<YouTubeEmbedPlayerProps> = ({
  contentId,
  url,
  videoId: initialVideoId,
  title,
  authorName,
  thumbnailUrl,
  verifiedPurchase = false,
  taggedProductId,
  taggedProductName,
  onSelectProduct,
  className = '',
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasError, setHasError] = useState(false);

  // Validate videoId
  let resolvedVideoId = initialVideoId;
  if (!resolvedVideoId && url) {
    const parsed = parseAndValidateYouTubeUrl(url);
    if (parsed.valid && parsed.videoId) {
      resolvedVideoId = parsed.videoId;
    }
  }

  if (!resolvedVideoId) {
    return (
      <div className={`p-4 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-xs flex items-center gap-2 ${className}`}>
        <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
        <span>Invalid YouTube video link or missing video identifier.</span>
      </div>
    );
  }

  const handleStartPlay = () => {
    setIsPlaying(true);
    if (contentId) {
      void recordContentAnalyticsApi({ contentId, eventType: 'youtube_embed_play' });
    }
  };

  const handleExternalClick = () => {
    if (contentId) {
      void recordContentAnalyticsApi({ contentId, eventType: 'youtube_external_click' });
    }
  };

  const fallbackThumbnail = thumbnailUrl || `https://i.ytimg.com/vi/${resolvedVideoId}/hqdefault.jpg`;
  const embedUrl = `https://www.youtube-nocookie.com/embed/${resolvedVideoId}?autoplay=1&rel=0&modestbranding=1`;
  const canonicalWatchUrl = `https://www.youtube.com/watch?v=${resolvedVideoId}`;

  return (
    <div className={`overflow-hidden rounded-xl border border-slate-200 bg-slate-900 text-white shadow-sm ${className}`}>
      {/* Video Container */}
      <div className="relative aspect-video w-full bg-black">
        {isPlaying && !hasError ? (
          <iframe
            src={embedUrl}
            title={title || 'PaikarMart YouTube Review Video'}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            onError={() => setHasError(true)}
          />
        ) : (
          <div className="group relative h-full w-full cursor-pointer" onClick={handleStartPlay}>
            <img
              src={fallbackThumbnail}
              alt={title || 'YouTube Review Video Preview'}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              referrerPolicy="no-referrer"
            />
            {/* Scrim overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/20" />

            {/* Play Button */}
            <div className="absolute inset-0 flex items-center justify-center">
              <button
                type="button"
                aria-label="Play YouTube Video"
                className="flex h-16 w-16 items-center justify-center rounded-full bg-red-600 text-white shadow-xl transition-all duration-200 group-hover:scale-110 group-hover:bg-red-500 focus:outline-none focus:ring-4 focus:ring-red-400/50"
              >
                <Play className="ml-1 h-7 w-7 fill-white text-white" />
              </button>
            </div>

            {/* Top metadata pill / badges */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-black/70 px-2 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                <span className="h-2 w-2 rounded-full bg-red-500" />
                YouTube Review
              </span>

              {verifiedPurchase && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600/90 px-2 py-1 text-[11px] font-semibold text-white shadow-sm backdrop-blur-sm">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verified Buyer
                </span>
              )}
            </div>

            {/* Bottom title & author */}
            <div className="absolute bottom-3 left-3 right-3">
              <p className="line-clamp-2 text-sm font-semibold text-white drop-shadow-md">
                {title || 'Community Product Video Review'}
              </p>
              {authorName && (
                <p className="mt-0.5 text-xs text-slate-300 drop-shadow">
                  Channel / Creator: {authorName}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Video Footer Info Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 px-4 py-2.5 text-xs text-slate-300 border-t border-slate-800">
        <div className="flex items-center gap-2">
          {taggedProductId && (
            <button
              type="button"
              onClick={() => onSelectProduct?.(taggedProductId)}
              className="inline-flex items-center gap-1 rounded-md bg-indigo-950/80 px-2.5 py-1 text-[11px] font-medium text-indigo-300 hover:bg-indigo-900 transition-colors"
            >
              <Tag className="h-3 w-3" />
              <span>{taggedProductName || 'Tagged Product'}</span>
            </button>
          )}
          <span className="text-[11px] text-slate-400">
            Official nocookie player
          </span>
        </div>

        <a
          href={canonicalWatchUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleExternalClick}
          className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white transition-colors"
        >
          <span>Watch on YouTube</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
};
