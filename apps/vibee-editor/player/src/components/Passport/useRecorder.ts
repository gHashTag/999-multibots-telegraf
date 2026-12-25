import { useEffect, useRef, useState } from 'react'
import { VOICE_RECORD_MAX_SECONDS } from '../../../../packages/vibee-atoms/src/spec/digital-passport.gen'

export const canRecord = () =>
  typeof MediaRecorder !== 'undefined' &&
  Boolean(navigator.mediaDevices?.getUserMedia)

/** One microphone recording, stopped by the person or by the time limit. */
export function useRecorder(onDone: (sound: Blob) => void) {
  const recorder = useRef<MediaRecorder | null>(null)
  const [left, setLeft] = useState<number | null>(null)

  const release = () => {
    recorder.current?.stream.getTracks().forEach(track => track.stop())
    recorder.current = null
  }

  useEffect(() => release, [])

  const recording = left !== null
  useEffect(() => {
    if (!recording) return
    const timer = window.setInterval(
      () => setLeft(s => (s === null ? s : Math.max(0, s - 1))),
      1000
    )
    const limit = window.setTimeout(
      () => recorder.current?.state === 'recording' && recorder.current.stop(),
      VOICE_RECORD_MAX_SECONDS * 1000
    )
    return () => {
      window.clearInterval(timer)
      window.clearTimeout(limit)
    }
  }, [recording])

  /** Rejects when the microphone is refused; the caller says so. */
  const start = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const r = new MediaRecorder(stream)
    const parts: Blob[] = []
    r.ondataavailable = e => parts.push(e.data)
    r.onstop = () => {
      release()
      setLeft(null)
      onDone(new Blob(parts, { type: r.mimeType }))
    }
    recorder.current = r
    r.start()
    setLeft(VOICE_RECORD_MAX_SECONDS)
  }

  return { left, start, stop: () => recorder.current?.stop() }
}
