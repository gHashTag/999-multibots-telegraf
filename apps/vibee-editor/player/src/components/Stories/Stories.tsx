import { useState, useRef, useCallback, useEffect } from 'react'
import { Plus, ChevronLeft, ChevronRight, Share, Check } from 'lucide-react'
import { useLanguage } from '@/hooks/useLanguage'
import { KitButton } from '../Kit/controls'
import type { ShareOutcome } from '@/lib/shareReel'
import './Stories.css'

export interface Story {
  id: string
  userId: number
  username: string
  displayName?: string
  avatarUrl?: string
  mediaUrl: string
  mediaType: 'image' | 'video'
  createdAt: string
  isViewed: boolean
  duration?: number
}

export interface StoryGroup {
  userId: number
  username: string
  displayName?: string
  avatarUrl?: string
  stories: Story[]
  hasUnviewed: boolean
}

interface StoriesProps {
  storyGroups: StoryGroup[]
  onStoryClick: (group: StoryGroup, storyIndex: number) => void
  onAddStory?: () => void
  currentUserAvatar?: string
}

export function Stories({
  storyGroups,
  onStoryClick,
  onAddStory,
  currentUserAvatar,
}: StoriesProps) {
  const { t } = useLanguage()
  const scrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const checkScroll = useCallback(() => {
    const container = scrollRef.current
    if (!container) return

    setCanScrollLeft(container.scrollLeft > 0)
    setCanScrollRight(
      container.scrollLeft < container.scrollWidth - container.clientWidth - 10
    )
  }, [])

  useEffect(() => {
    checkScroll()
    const container = scrollRef.current
    if (container) {
      container.addEventListener('scroll', checkScroll)
      return () => container.removeEventListener('scroll', checkScroll)
    }
  }, [checkScroll, storyGroups])

  const scroll = useCallback((direction: 'left' | 'right') => {
    const container = scrollRef.current
    if (!container) return

    const scrollAmount = 200
    container.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    })
  }, [])

  return (
    <div className="stories">
      {canScrollLeft && (
        <KitButton
          className="stories__arrow stories__arrow--left"
          onClick={() => scroll('left')}
        >
          <ChevronLeft size={20} />
        </KitButton>
      )}

      <div className="stories__scroll" ref={scrollRef}>
        {/* Add Story Button */}
        {onAddStory && (
          <KitButton
            className="story-item story-item--add"
            onClick={onAddStory}
          >
            <div className="story-item__avatar-wrapper">
              {currentUserAvatar ? (
                <img
                  src={currentUserAvatar}
                  alt="Your story"
                  className="story-item__avatar"
                  onError={e => {
                    ;(e.currentTarget as HTMLImageElement).style.display =
                      'none'
                  }}
                />
              ) : (
                <div className="story-item__avatar story-item__avatar--placeholder" />
              )}
              <div className="story-item__add-icon">
                <Plus size={14} />
              </div>
            </div>
            <span className="story-item__name">{t('stories.your_story')}</span>
          </KitButton>
        )}

        {/* Story Groups */}
        {storyGroups.map(group => (
          <KitButton
            key={group.userId}
            className={`story-item ${group.hasUnviewed ? 'story-item--unviewed' : ''}`}
            onClick={() => onStoryClick(group, 0)}
          >
            <div className="story-item__avatar-wrapper">
              {group.avatarUrl ? (
                <img
                  src={group.avatarUrl}
                  alt={group.username}
                  onError={e => {
                    ;(e.currentTarget as HTMLImageElement).style.display =
                      'none'
                  }}
                  className="story-item__avatar"
                />
              ) : (
                <div className="story-item__avatar story-item__avatar--placeholder">
                  {(group.displayName || group.username)[0].toUpperCase()}
                </div>
              )}
            </div>
            <span className="story-item__name">
              {group.displayName || group.username}
            </span>
          </KitButton>
        ))}
      </div>

      {canScrollRight && (
        <KitButton
          className="stories__arrow stories__arrow--right"
          onClick={() => scroll('right')}
        >
          <ChevronRight size={20} />
        </KitButton>
      )}
    </div>
  )
}

// Story Viewer Modal
interface StoryViewerProps {
  group: StoryGroup
  initialIndex?: number
  onClose: () => void
  onNext?: () => void
  onPrev?: () => void
  /**
   * The share press (plan-reel.t27 v4): when it is given, the header carries
   * it; the outcome shows on the press itself and fades.
   */
  onShare?: (story: Story) => Promise<ShareOutcome>
}

export function StoryViewer({
  group,
  initialIndex = 0,
  onClose,
  onNext,
  onPrev,
  onShare,
}: StoryViewerProps) {
  const { t } = useLanguage()
  const [currentIndex, setCurrentIndex] = useState(initialIndex)
  const [mediaBroken, setMediaBroken] = useState(false)
  const [progress, setProgress] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  // The share press answers on itself: 'copied'/'failed' shows for a moment
  // on the story it was pressed on, and fades (plan-reel.t27 v4).
  const [share, setShare] = useState<{ at: number; how: ShareOutcome } | null>(
    null
  )
  useEffect(() => {
    if (!share) return
    const id = window.setTimeout(() => setShare(null), 2500)
    return () => window.clearTimeout(id)
  }, [share])
  const videoRef = useRef<HTMLVideoElement>(null)
  const timerRef = useRef<number | undefined>(undefined)

  const currentStory = group.stories[currentIndex]
  const storyDuration = currentStory?.duration || 5000

  const goToNext = useCallback(() => {
    if (currentIndex < group.stories.length - 1) {
      setCurrentIndex(prev => prev + 1)
      setProgress(0)
    } else {
      onNext?.() || onClose()
    }
  }, [currentIndex, group.stories.length, onNext, onClose])

  const goToPrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1)
      setProgress(0)
    } else {
      onPrev?.()
    }
  }, [currentIndex, onPrev])

  // Auto-advance timer
  useEffect(() => {
    if (isPaused) return

    const interval = 50
    const step = (interval / storyDuration) * 100

    timerRef.current = window.setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          goToNext()
          return 0
        }
        return prev + step
      })
    }, interval)

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [currentIndex, isPaused, storyDuration, goToNext])

  // Handle tap to pause/navigate
  const handleTap = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
      const clientX = 'touches' in e ? e.changedTouches[0].clientX : e.clientX
      const relativeX = (clientX - rect.left) / rect.width

      if (relativeX < 0.3) {
        goToPrev()
      } else if (relativeX > 0.7) {
        goToNext()
      }
    },
    [goToPrev, goToNext]
  )

  const handleHoldStart = useCallback(() => setIsPaused(true), [])
  const handleHoldEnd = useCallback(() => setIsPaused(false), [])

  if (!currentStory) return null

  return (
    <div className="story-viewer">
      <div className="story-viewer__header">
        <div className="story-viewer__progress-bars">
          {group.stories.map((_, index) => (
            <div key={index} className="story-viewer__progress-bar">
              <div
                className="story-viewer__progress-fill"
                style={{
                  width:
                    index < currentIndex
                      ? '100%'
                      : index === currentIndex
                        ? `${progress}%`
                        : '0%',
                }}
              />
            </div>
          ))}
        </div>

        <div className="story-viewer__user">
          {group.avatarUrl && (
            <img
              src={group.avatarUrl}
              alt=""
              className="story-viewer__avatar"
              onError={e => {
                ;(e.currentTarget as HTMLImageElement).style.display = 'none'
              }}
            />
          )}
          <span className="story-viewer__username">{group.username}</span>
        </div>

        <KitButton className="story-viewer__close" onClick={onClose}>
          ×
        </KitButton>
        {onShare && (
          <KitButton
            type="button"
            className="story-viewer__share"
            aria-label={t('story.share')}
            title={t(
              share?.at === currentIndex && share.how === 'copied'
                ? 'story.share_copied'
                : share?.at === currentIndex && share.how === 'failed'
                  ? 'story.share_failed'
                  : 'story.share'
            )}
            onClick={() => {
              const at = currentIndex
              void onShare(currentStory).then(how => setShare({ at, how }))
            }}
          >
            {share?.at === currentIndex && share.how === 'copied' ? (
              <Check size={20} />
            ) : (
              <Share size={20} />
            )}
          </KitButton>
        )}
      </div>

      <div
        className="story-viewer__content"
        onClick={handleTap}
        onMouseDown={handleHoldStart}
        onMouseUp={handleHoldEnd}
        onTouchStart={handleHoldStart}
        onTouchEnd={handleHoldEnd}
      >
        {currentStory.mediaType === 'video' ? (
          <video
            ref={videoRef}
            src={currentStory.mediaUrl}
            autoPlay
            muted
            playsInline
            className="story-viewer__media"
          />
        ) : mediaBroken ? (
          /*
           * A STORY'S PICTURE IS THE STORY. Hiding it would leave a black
           * rectangle a person reads as "the end" and taps past. The one
           * sentence says what happened; the tap-through still works, because
           * a story that failed is still a story to move on from.
           */
          <p className="story-viewer__broken" role="status">
            {t('feed.videoError')}
          </p>
        ) : (
          <img
            src={currentStory.mediaUrl}
            alt=""
            className="story-viewer__media"
            onError={() => setMediaBroken(true)}
          />
        )}
      </div>
    </div>
  )
}
