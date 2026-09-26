import { useCallback, useEffect, useRef } from 'react'

import { synthesizeSpeech } from '../http/synthesize-speech'

/**
 * Speaks English text: the API's voice first, the browser's voice when the API
 * has no key or fails. Stops whatever is playing when the caller unmounts.
 */
export function useEnglishSpeech() {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const audioUrlRef = useRef<string | null>(null)

  const stop = useCallback(() => {
    audioRef.current?.pause()
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current)
    audioUrlRef.current = null
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel()
  }, [])

  useEffect(() => stop, [stop])

  return useCallback(
    async (text: string) => {
      stop()
      try {
        const { audioBase64, mimeType } = await synthesizeSpeech(text)
        const bytes = Uint8Array.from(atob(audioBase64), (character) => character.charCodeAt(0))
        const audioUrl = URL.createObjectURL(new Blob([bytes], { type: mimeType }))
        audioUrlRef.current = audioUrl
        audioRef.current = new Audio(audioUrl)
        await audioRef.current.play()
      } catch {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
        const utterance = new SpeechSynthesisUtterance(text)
        utterance.lang = 'en-US'
        window.speechSynthesis.speak(utterance)
      }
    },
    [stop],
  )
}
