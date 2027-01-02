import { useEffect, useState } from 'react'
import { Check, Share } from 'lucide-react'
import * as SPEC from '@/spec/plan-reel.gen'
import {
  PREVIEW_CARD_PX,
  pictureOf,
  previewHeight,
  previewSrc,
} from '@/lib/planReel'
import { shareReel, type ShareOutcome } from '@/lib/shareReel'
import { useLanguage } from '@/hooks/useLanguage'
import { KitButton } from '../Kit/controls'
import './ReelPreview.css'

/**
 * ONE REEL, AS A PICTURE (plan-reel.t27): the reel's own frame, 9:16, muted,
 * never playing by itself; a press opens the reel. Where the server kept its
 * poster (v3: that frame, drawn once), the card shows the poster and never
 * fetches the video; where none is kept, or the poster fails to load, the
 * browser draws the frame from the video's metadata.
 *
 * v4: the card carries the share press beside the watch press; its answer
 * shows on itself for a moment and fades.
 */
export function ReelPreview({
  url,
  poster,
  label,
  width = PREVIEW_CARD_PX,
}: {
  url: string
  /** The server's poster of this reel, when one is kept. */
  poster?: string | null
  /** What a screen reader says, and the press's title: "watch: <topic>". */
  label: string
  width?: number
}) {
  const { t } = useLanguage()
  // A poster that will not load gives way to the frame, never a broken icon.
  const [broken, setBroken] = useState(false)
  const [how, setHow] = useState<ShareOutcome | null>(null)
  useEffect(() => {
    if (!how) return
    const id = window.setTimeout(() => setHow(null), 2500)
    return () => window.clearTimeout(id)
  }, [how])
  return (
    <div
      className="reel-preview"
      style={{ width, height: previewHeight(width) }}
    >
      <a
        className="reel-preview__open"
        href={url}
        target="_blank"
        rel="noreferrer"
        aria-label={label}
        title={label}
      >
        {pictureOf(poster) === SPEC.PICTURE_POSTER && !broken ? (
          <img
            className="reel-preview__frame"
            src={poster as string}
            alt=""
            loading="lazy"
            decoding="async"
            aria-hidden="true"
            onError={() => setBroken(true)}
          />
        ) : (
          <video
            className="reel-preview__frame"
            src={previewSrc(url)}
            muted
            playsInline
            preload="metadata"
            aria-hidden="true"
            tabIndex={-1}
          />
        )}
        <span className="reel-preview__play" aria-hidden="true">
          ▶
        </span>
      </a>
      <KitButton
        type="button"
        className="reel-preview__share"
        aria-label={t('story.share')}
        title={t(
          how === 'copied'
            ? 'story.share_copied'
            : how === 'failed'
              ? 'story.share_failed'
              : 'story.share'
        )}
        onClick={() => void shareReel(url, label).then(setHow)}
      >
        {how === 'copied' ? <Check size={14} /> : <Share size={14} />}
      </KitButton>
    </div>
  )
}
