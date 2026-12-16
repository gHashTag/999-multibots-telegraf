import React from 'react'
import { getVideoMetadata } from '@remotion/media-utils'
import { Composition } from 'remotion'
import {
  SplitTalkingHead,
  SplitTalkingHeadSchema,
} from './compositions/SplitTalkingHead'
import { NoirReel, NoirReelSchema } from './compositions/NoirReel'
import {
  TrinityBlogReel,
  TrinityBlogReelSchema,
} from './compositions/TrinityBlogReel'
import {
  LeelaPlanReel,
  LeelaPlanReelSchema,
} from './compositions/LeelaPlanReel'
import { RelaunchReel, RelaunchReelSchema } from './compositions/RelaunchReel'
import {
  FactoryTalkingHead,
  FactoryTalkingHeadSchema,
} from './factory/TemplateFactory'
import * as SPLIT from './spec/split-reel.gen'
import * as LEELA from './spec/leela-canon.gen'
import * as FACTORY from './spec/reel-factory.gen'
import { resolveMediaPath } from './shared/mediaPath'
import {
  CAPTION_DEFAULTS,
  DEFAULT_MUSIC_VOLUME,
  DEFAULT_AVATAR_CONFIG,
} from './constants/captions'

/**
 * The default segment table is split-reel's, made into props here: kind,
 * cumulative start, duration, and the b-roll only where the spec names one.
 */
const DEFAULT_SPLIT_SEGMENTS = SPLIT.DEFAULT_SEGMENT_KINDS.map(
  (type: string, index: number) => {
    const bRollUrl = SPLIT.DEFAULT_SEGMENT_BROLLS[index]
    return {
      type: type as 'split' | 'fullscreen',
      startFrame: SPLIT.DEFAULT_SEGMENT_FRAMES.slice(0, index).reduce(
        (sum, frames) => sum + frames,
        0
      ),
      durationFrames: SPLIT.DEFAULT_SEGMENT_FRAMES[index],
      ...(bRollUrl ? { bRollUrl, bRollType: 'video' as const } : {}),
      caption: '',
    }
  }
)
const DEFAULT_SPLIT_FRAMES = SPLIT.DEFAULT_SEGMENT_FRAMES.reduce(
  (sum, frames) => sum + frames,
  0
)

/**
 * Это ЕДИНСТВЕННЫЙ граф, который бандлит рендер-сервер (render-server.ts,
 * entryPoint ./src/index.ts). Что не зарегистрировано здесь — недоступно ни
 * через `GET /compositions`, ни через `POST /render`, а значит недоступно и
 * мини-аппу. Отдельные точки входа (index.noir.ts, index.blog.ts) остаются
 * для локального CLI-рендера, но регистрация ЗДЕСЬ — то, что открывает
 * шаблоны другим людям.
 */
export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* RelaunchReel — промо «рилсы прямо в боте». Без внешних медиа:
          рендерится где угодно без сети, в отличие от SplitTalkingHead. */}
      <Composition
        id="RelaunchReel"
        component={RelaunchReel}
        durationInFrames={540}
        fps={30}
        width={1080}
        height={1920}
        schema={RelaunchReelSchema}
        defaultProps={{
          botHandle: '@t27ai_bot',
          ctaCommand: '/start',
          accentA: '#FFD700',
          accentB: '#00FF88',
          accentC: '#FFFFFF',
        }}
      />

      {/* ReelFactory: one configurable talking-head machine. Every knob below is
          a prop; manual callers may set any of them without a code change. */}
      <Composition
        id="ReelFactory"
        component={FactoryTalkingHead}
        durationInFrames={FACTORY.FALLBACK_DURATION_SEC * FACTORY.FPS}
        fps={FACTORY.FPS}
        width={FACTORY.FRAME_WIDTH}
        height={FACTORY.FRAME_HEIGHT}
        schema={FactoryTalkingHeadSchema}
        defaultProps={FactoryTalkingHeadSchema.parse({
          lipSyncVideo: FACTORY.DEFAULT_LIPSYNC,
          backgroundVideos: [...FACTORY.DEFAULT_BROLLS],
          avatarPosition: FACTORY.DEFAULT_AVATAR_POSITION,
          circleSizePercent: FACTORY.DEFAULT_CIRCLE_SIZE_PCT,
          circleBottomPercent: FACTORY.DEFAULT_CIRCLE_BOTTOM_PCT,
          circleLeftPx: FACTORY.DEFAULT_CIRCLE_LEFT_PX,
          hookStyle: FACTORY.DEFAULT_HOOK_STYLE,
          hookText: '',
          hookDuration: FACTORY.DEFAULT_HOOK_DURATION_SEC,
          captionStyle: FACTORY.DEFAULT_CAPTION_STYLE,
          captions: [],
          captionPosition: FACTORY.DEFAULT_CAPTION_POSITION,
          captionFontSize: FACTORY.DEFAULT_CAPTION_FONT_SIZE,
          captionFontColor: FACTORY.DEFAULT_CAPTION_FONT_COLOR,
          captionHighlightColor: FACTORY.DEFAULT_CAPTION_HIGHLIGHT_COLOR,
          bRollPattern: FACTORY.DEFAULT_BROLL_PATTERN,
          bRollDuration: FACTORY.DEFAULT_BROLL_DURATION_SEC,
          bRollGapDuration: FACTORY.DEFAULT_BROLL_GAP_SEC,
          vignetteStrength: FACTORY.DEFAULT_VIGNETTE_STRENGTH,
          colorCorrection: FACTORY.DEFAULT_COLOR_CORRECTION,
          musicVolume: FACTORY.DEFAULT_MUSIC_VOLUME,
          filmGrainOpacity: FACTORY.DEFAULT_FILM_GRAIN_OPACITY,
          glassMorphism: FACTORY.DEFAULT_GLASS_MORPHISM,
          coverDuration: FACTORY.DEFAULT_COVER_DURATION_SEC,
        })}
        calculateMetadata={async ({ props }) => {
          const fps = FACTORY.FPS
          let durationInFrames = FACTORY.FALLBACK_DURATION_SEC * FACTORY.FPS
          try {
            const metadata = await getVideoMetadata(
              resolveMediaPath(props.lipSyncVideo)
            )
            durationInFrames = Math.round(metadata.durationInSeconds * fps)
          } catch (e) {
            console.warn(
              'ReelFactory: lipsync not measured, using fallback duration:',
              e
            )
          }
          return { durationInFrames }
        }}
      />

      {/* SplitTalkingHead - Main template */}
      <Composition
        id="SplitTalkingHead"
        component={SplitTalkingHead}
        durationInFrames={DEFAULT_SPLIT_FRAMES}
        fps={SPLIT.FPS}
        width={1080}
        height={1920}
        schema={SplitTalkingHeadSchema}
        defaultProps={SplitTalkingHeadSchema.parse({
          lipSyncVideo: '/lipsync/lipsync.mp4',
          captionLanguage: 'ru',
          captionColor: SPLIT.CAPTION_COLOR,
          splitRatio: SPLIT.SPLIT_PCT / 100,
          backgroundMusic: '',
          musicVolume: DEFAULT_MUSIC_VOLUME,
          segments: DEFAULT_SPLIT_SEGMENTS,
          ctaText: SPLIT.OWNER_CTA,
          ctaColor: SPLIT.HOUSE_CALL_COLOR,
          captions: [],
          showCaptions: true,
          captionStyle: {
            fontSize: 56,
            fontFamily: 'Unbounded',
            fontWeight: 900,
            showShadow: true,
            highlightColor: CAPTION_DEFAULTS.highlightColor,
          },
          // Avatar settings
          avatarSettingsTab: 'split' as const,
          avatarAnimation: 'pop' as const,
          // Avatar border effect
          avatarBorderEffect: 'none' as const,
          avatarBorderColor: DEFAULT_AVATAR_CONFIG.borderColor,
          avatarBorderColor2: DEFAULT_AVATAR_CONFIG.borderColor2,
          avatarBorderWidth: 4,
          avatarBorderIntensity: 1.0,
          // The face fills the split half and is framed for a talking head.
          splitIsCircle: false,
          splitCircleSize: SPLIT.SPLIT_PCT,
          splitFacePosition: `${SPLIT.STUDIO_FACE_X_PCT}% ${SPLIT.STUDIO_FACE_Y_PCT}%`,
          fullscreenFacePosition: `${SPLIT.STUDIO_FACE_X_PCT}% ${SPLIT.STUDIO_FACE_Y_PCT}%`,
          // The call at the end, on the held last frame (split-reel.t27 v5).
          pauseSec: SPLIT.CTA_PAUSE_SEC,
          // Image overlays
          imageOverlays: [],
        })}
        calculateMetadata={async ({ props }) => {
          const fps = 30
          let durationInFrames = 1020 // Default fallback

          // Get actual video duration
          try {
            const videoUrl = resolveMediaPath(props.lipSyncVideo)
            const metadata = await getVideoMetadata(videoUrl)
            durationInFrames = Math.ceil(metadata.durationInSeconds * fps)
            console.log(
              `📏 LipSync video duration: ${metadata.durationInSeconds.toFixed(2)}s = ${durationInFrames} frames`
            )
          } catch (e) {
            console.warn(
              'Could not get video metadata, using default duration:',
              e
            )
          }

          // The voice, then the pause with the call (split-reel.t27 v5). A
          // lipsync that runs on in silence past its last word is cut at the
          // word: the call starts where the speech ends, not the file.
          if (props.speechSec && props.speechSec > 0)
            durationInFrames = Math.min(
              durationInFrames,
              Math.ceil(props.speechSec * fps)
            )
          const pauseFrames = Math.round((props.pauseSec ?? 0) * fps)
          return {
            durationInFrames: durationInFrames + pauseFrames,
            props: { ...props, lipFrames: durationInFrames },
          }
        }}
      />

      {/* NoirReel — канон клуба «Золотая Литейная»: ч/б нуар + графика главной t27.ai */}
      <Composition
        id="NoirReel"
        component={NoirReel as never}
        durationInFrames={810}
        fps={30}
        width={1080}
        height={1920}
        schema={NoirReelSchema}
        defaultProps={{
          lipSyncVideo: '/lipsync/lipsync.mp4',
          captions: [],
          cutaways: [],
          music: '',
          musicVolume: 0.07,
          brand: {
            masthead: 'Trinity S³AI',
            eyebrow: 'Закрытый клуб · набор волнами',
            name: 'Золотая Литейная',
            cta: 't27.ai/foundry',
            sub: 'оплата в боте · @t27ai_bot',
          },
        }}
        calculateMetadata={async ({ props }) => {
          // Длину диктует дорожка: константа рассинхронизирует финал.
          if (!props.lipSyncVideo) return {}
          try {
            const meta = await getVideoMetadata(
              resolveMediaPath(props.lipSyncVideo)
            )
            return { durationInFrames: Math.round(meta.durationInSeconds * 30) }
          } catch {
            return {}
          }
        }}
      />

      {/* TrinityBlogReel — канон блога: барочная гравюра, золото только заголовок */}
      <Composition
        id="TrinityBlogReel"
        component={TrinityBlogReel as never}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        schema={TrinityBlogReelSchema}
        defaultProps={{
          lang: 'ru' as const,
          title: 'Заголовок поста',
          subtitle: '',
          dateline: '',
          tags: [],
          plates: [],
          lesson: 'Проверено измерением, а не заявлено.',
          invariant: 'measured, not claimed',
          url: 't27.ai/blog',
          year: 'MMXXVI',
          musicVolume: 0.05,
          captions: [],
        }}
        calculateMetadata={async ({ props }) => {
          // Акты делят длину долями — длина берётся из последнего слова озвучки.
          const last = props.captions?.length
            ? Math.max(...props.captions.map((c: { endMs: number }) => c.endMs))
            : 0
          if (!last) return {}
          return { durationInFrames: Math.round((last / 1000 + 1.2) * 30) }
        }}
      />

      {/* LeelaPlanReel: one throw, one plan, one observation; every word is canon */}
      <Composition
        id="LeelaPlanReel"
        component={LeelaPlanReel as never}
        durationInFrames={LEELA.DURATION_SECONDS * LEELA.FPS}
        fps={LEELA.FPS}
        width={LEELA.FRAME_WIDTH}
        height={LEELA.FRAME_HEIGHT}
        schema={LeelaPlanReelSchema}
        defaultProps={{
          lang: 'ru' as const,
          plan: LEELA.START_LOKA,
          showBoard: true,
          musicVolume: 0.05,
        }}
      />
    </>
  )
}
