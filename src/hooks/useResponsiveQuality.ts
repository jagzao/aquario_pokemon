import { useEffect, useState } from 'react'

export type Quality = {
  isMobile: boolean
  dpr: [number, number]
  antialias: boolean
  bubbleCount: number
  decorDensity: number
  reducedMotion: boolean
}

function compute(): Quality {
  const isMobile = window.matchMedia('(max-width: 768px), (pointer: coarse)').matches
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const bubbles = isMobile ? 55 : 160
  return {
    isMobile,
    dpr: isMobile ? [1, 1] : [1, 1.5],
    antialias: !isMobile,
    bubbleCount: reducedMotion ? Math.floor(bubbles / 3) : bubbles,
    decorDensity: isMobile ? 0.55 : 1,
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
