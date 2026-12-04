import React from 'react';
import { Plus } from 'lucide-react';
import { Story, StoryReactionType, User } from '@/types';
import { DEFAULT_AVATAR_URL, safeMediaSrc } from '@/shared/utils';
import { useLanguage } from '@/contexts/LanguageContext';

const STORY_BACKDROPS = [
  'linear-gradient(145deg, var(--pm-accent), var(--pm-card))',
  'linear-gradient(145deg, var(--pm-success), var(--pm-card))',
  'linear-gradient(145deg, var(--pm-warning), var(--pm-card))',
  'linear-gradient(145deg, var(--pm-danger), var(--pm-card))',
] as const;

const REACTION_EMOJI: Record<StoryReactionType, string> = {
  heart: '❤️',
  clap: '👏',
  laugh: '😂',
};

function getAggregateStoryReactions(story: Story): { total: number; topEmoji: string } {
  const heart = story.reactionsCount?.heart ?? 0;
  const clap = story.reactionsCount?.clap ?? 0;
  const laugh = story.reactionsCount?.laugh ?? 0;
  const total = heart + clap + laugh;
  if (story.userReaction) {
    return { total, topEmoji: REACTION_EMOJI[story.userReaction] };
  }
  if (clap > heart && clap >= laugh) return { total, topEmoji: REACTION_EMOJI.clap };
  if (laugh > heart && laugh > clap) return { total, topEmoji: REACTION_EMOJI.laugh };
  return { total, topEmoji: REACTION_EMOJI.heart };
}

interface StoriesTrayProps {
  stories: Story[];
  currentUser: User;
  seenStoryIds?: string[];
  onSelectStory?: (story: Story) => void;
  onCreateStory?: () => void;
  onOpenComposer?: (initialType?: 'story' | 'regular') => void;
}

export const StoriesTray: React.FC<StoriesTrayProps> = ({
  stories,
  currentUser,
  seenStoryIds = [],
  onSelectStory,
  onCreateStory,
  onOpenComposer,
}) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const handleCreateClick = () => {
    if (onOpenComposer) {
      onOpenComposer('story');
    } else if (onCreateStory) {
      onCreateStory();
    }
  };

  const ownStoriesAggregate = stories
    .filter(
      (s) =>
        s.id !== 'story_user' &&
        (s.authorId === currentUser.id ||
          s.authorName.toLowerCase() === currentUser.name.toLowerCase())
    )
    .reduce((sum, s) => sum + getAggregateStoryReactions(s).total, 0);

  return (
    <div
      className="w-full overflow-x-auto no-scrollbar py-1"
      aria-label={isBn ? 'সাম্প্রতিক স্টোরি ও পোস্ট' : 'Recent stories & posts'}
    >
      <div className="flex min-w-max items-center gap-2.5 px-0.5">
        {/* Unified Create Story or Post Card */}
        <button
          type="button"
          onClick={handleCreateClick}
          aria-label={isBn ? 'নতুন পোস্ট বা স্টোরি তৈরি করুন' : 'Create a new post or story'}
          className="relative flex h-36 w-24 shrink-0 cursor-pointer flex-col justify-between overflow-hidden rounded-[20px] border border-[var(--pm-border)] bg-[var(--pm-card)] shadow-[0_2px_10px_rgba(0,0,0,0.05)] group sm:h-48 sm:w-32 pm-touch active:scale-[0.98] transition-all hover:border-[var(--pm-accent-border)] text-left"
        >
          <div className="relative h-24 sm:h-32 w-full overflow-hidden bg-[var(--pm-surface)]">
            <img
              src={safeMediaSrc(currentUser.avatar, DEFAULT_AVATAR_URL)}
              alt={currentUser.name}
              referrerPolicy="no-referrer"
              onError={(event) => {
                event.currentTarget.src = DEFAULT_AVATAR_URL;
              }}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            {ownStoriesAggregate > 0 && (
              <span
                title={
                  isBn
                    ? `আপনার স্টোরিতে মোট ${ownStoriesAggregate}টি প্রতিক্রিয়া`
                    : `${ownStoriesAggregate} total reactions on your stories`
                }
                className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-slate-950/85 backdrop-blur-sm border border-white/25 px-1.5 py-0.5 text-[10px] font-bold text-white shadow-sm tabular-nums"
              >
                <span aria-hidden="true">❤️</span>
                <span>{ownStoriesAggregate.toLocaleString()}</span>
              </span>
            )}
          </div>
          <div className="relative h-12 bg-[var(--pm-card)] flex flex-col items-center justify-end pb-1.5 px-1">
            <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] flex items-center justify-center ring-4 ring-[var(--pm-card)] shadow-sm group-hover:brightness-105 transition-all">
              <Plus className="w-4 h-4" />
            </div>
            <span className="text-[10px] sm:text-[11px] font-bold text-[var(--pm-text)] truncate w-full text-center">
              {isBn ? 'তৈরি করুন +' : 'Create +'}
            </span>
          </div>
        </button>

        {/* Friend / Brand Stories */}
        {stories
          .filter((s) => s.id !== 'story_user')
          .map((story, index) => {
            const isSeen = Boolean(story.viewed || seenStoryIds.includes(story.id));
            const { total, topEmoji } = getAggregateStoryReactions(story);
            return (
              <button
                key={story.id}
                type="button"
                onClick={() => onSelectStory?.(story)}
                aria-label={`${story.authorName} ${isBn ? 'এর স্টোরি দেখুন' : 'story'}${
                  total > 0 ? ` (${total})` : ''
                }`}
                className="relative w-24 sm:w-32 h-36 sm:h-48 rounded-[20px] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.06)] shrink-0 group cursor-pointer border border-[var(--pm-border)] hover:border-[var(--pm-accent-border)] transition-all active:scale-[0.98] pm-touch text-left"
              >
                {/* Story Backdrop Image */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{ background: STORY_BACKDROPS[index % STORY_BACKDROPS.length] }}
                />
                {story.mediaUrl?.trim() && (
                  <img
                    src={story.mediaUrl.trim()}
                    alt=""
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    onError={(event) => {
                      event.currentTarget.style.display = 'none';
                    }}
                    className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ${
                      isSeen ? 'opacity-80' : 'opacity-100'
                    }`}
                  />
                )}

                {/* Gradient Scrim */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/25" />

                {/* Live indicator on top-right so avatar badge remains unobstructed */}
                {story.isLive && (
                  <span className="absolute top-2.5 right-2.5 px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-bold uppercase shadow-xs">
                    {isBn ? 'লাইভ' : 'Live'}
                  </span>
                )}

                {/* Author Avatar with Seen vs Unseen Story Ring + Aggregate Reaction Count */}
                <div className="absolute top-2.5 left-2.5">
                  <div
                    className={`p-[2px] rounded-full ${
                      story.isLive
                        ? 'bg-gradient-to-tr from-rose-500 to-amber-500'
                        : isSeen
                          ? 'bg-white/35'
                          : 'bg-gradient-to-tr from-[var(--pm-accent)] via-emerald-400 to-amber-400'
                    }`}
                  >
                    <img
                      src={safeMediaSrc(story.authorAvatar, DEFAULT_AVATAR_URL)}
                      alt={story.authorName}
                      referrerPolicy="no-referrer"
                      onError={(event) => {
                        event.currentTarget.src = DEFAULT_AVATAR_URL;
                      }}
                      className="w-8 h-8 rounded-full object-cover border border-black/25 bg-[var(--pm-card)]"
                    />
                  </div>
                  {total > 0 && (
                    <span
                      data-testid={`story-avatar-reactions-${story.id}`}
                      title={
                        isBn
                          ? `মোট ${total}টি প্রতিক্রিয়া (❤️ ${story.reactionsCount?.heart ?? 0} · 👏 ${
                              story.reactionsCount?.clap ?? 0
                            } · 😂 ${story.reactionsCount?.laugh ?? 0})`
                          : `${total} reactions (❤️ ${story.reactionsCount?.heart ?? 0} · 👏 ${
                              story.reactionsCount?.clap ?? 0
                            } · 😂 ${story.reactionsCount?.laugh ?? 0})`
                      }
                      className={`absolute -bottom-1.5 -right-2 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold leading-none shadow-sm border tabular-nums ${
                        story.userReaction
                          ? 'bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] border-white/60'
                          : 'bg-slate-950/90 text-white border-white/25 backdrop-blur-sm'
                      }`}
                    >
                      <span aria-hidden="true">{topEmoji}</span>
                      <span>{total.toLocaleString()}</span>
                    </span>
                  )}
                </div>

                {/* Author Name */}
                <div className="absolute bottom-2 left-2 right-2">
                  <p className="text-[11px] font-bold text-white drop-shadow-xs truncate">
                    {story.authorName}
                  </p>
                </div>
              </button>
            );
          })}
      </div>
    </div>
  );
};
