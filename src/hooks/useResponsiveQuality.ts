import { useEffect, useState } from 'react'

export type Quality = {
  isMobile: boolean
  dpr: [number, number]
  antialias: boolean
  bubbleCount: number
  decorDensity: number
  reducedMotion: boolean
}

// Implementación parcial de RN7 (.agents/memory/tasks/aquarium-tunnel.md): la spec
// pide 3 niveles LOW(DPR 0.8)/MEDIUM(1)/HIGH(1.5); esto solo cubre un nivel LOW
// adicional por hardware débil (desktop o mobile), no la matriz completa de
// partículas/vidrio/postpro por nivel — deliberadamente acotado.
function isLowEndDevice(): boolean {
  return typeof navigator !== 'undefined' && (navigator.hardwareConcurrency ?? 8) <= 4
}

function compute(): Quality {
  const isMobile = window.matchMedia('(max-width: 768px), (pointer: coarse)').matches
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const lowEnd = isLowEndDevice()
  const bubbles = isMobile ? 55 : 160
  const bubbleCount = lowEnd ? Math.floor(bubbles * 0.6) : bubbles
  return {
    isMobile,
    dpr: lowEnd ? [0.8, 0.8] : isMobile ? [1, 1] : [1, 1.5],
    antialias: !isMobile,
    bubbleCount: reducedMotion ? Math.floor(bubbleCount / 3) : bubbleCount,
    decorDensity: lowEnd ? (isMobile ? 0.4 : 0.7) : isMobile ? 0.55 : 1,
    reducedMotion,
  }
}

export function useResponsiveQuality(): Quality {
  const [quality, setQuality] = useState(compute)

  useEffect(() => {
    const mqs = [
      window.matchMedia('(max-width: 768px), (pointer: coarse)'),
      window.matchMedia('(prefers-reduced-motion: reduce)'),
    ]
    const update = () => setQuality(compute())
    mqs.forEach((mq) => mq.addEventListener('change', update))
    return () => mqs.forEach((mq) => mq.removeEventListener('change', update))
  }, [])

  return quality
}
