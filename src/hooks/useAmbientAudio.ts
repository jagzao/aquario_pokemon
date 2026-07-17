import { useEffect, useRef, useState } from 'react'

const STORAGE_KEY = 'aquarium-audio-enabled'

export function useAmbientAudio() {
  const [enabled, setEnabled] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true'
    } catch {
      return false
    }
  })
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    // ponytail: audio legal no disponible; infraestructura lista, placeholder documentado
    audioRef.current = new Audio('/audio/underwater-ambient.mp3')
    audioRef.current.loop = true
    audioRef.current.volume = 0.25
    audioRef.current.preload = 'none'

    return () => {
      audioRef.current?.pause()
      audioRef.current = null
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, String(enabled))
    } catch {
      // ignore
    }

    const audio = audioRef.current
    if (!audio) return

    if (enabled) {
      const playPromise = audio.play()
      playPromise?.catch(() => {
        // Autoplay blocked or missing file; surface stays toggleable
      })
    } else {
      audio.pause()
    }
  }, [enabled])

  return {
    enabled,
    toggle: () => setEnabled((v) => !v),
  }
}
