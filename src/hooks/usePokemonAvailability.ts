import { useCallback, useEffect, useState } from 'react'
import type { PokemonAvailability, PokemonData } from '../types/pokemon'

/**
 * Clasifica cada Pokémon por si su GLB real responde (HEAD) antes de intentar
 * montarlo — así el Canvas nunca renderiza un fallback procedural para un
 * modelo ausente. `markBroken` degrada un 'ready' a 'broken' si el GLB
 * responde pero falla al parsear/renderizar (detectado vía ErrorBoundary).
 */
export function usePokemonAvailability(list: PokemonData[]) {
  const [status, setStatus] = useState<Record<string, PokemonAvailability>>(() =>
    Object.fromEntries(list.map((p) => [p.id, 'missing' as PokemonAvailability])),
  )

  useEffect(() => {
    let cancelled = false
    list.forEach((p) => {
      fetch(p.model.path, { method: 'HEAD' })
        .then((res) => {
          if (cancelled) return
          setStatus((prev) => ({ ...prev, [p.id]: res.ok ? 'ready' : 'missing' }))
        })
        .catch(() => {
          if (cancelled) return
          setStatus((prev) => ({ ...prev, [p.id]: 'missing' }))
        })
    })
    return () => {
      cancelled = true
    }
  }, [list])

  const markBroken = useCallback((id: string) => {
    setStatus((prev) => (prev[id] === 'ready' ? { ...prev, [id]: 'broken' } : prev))
  }, [])

  return { status, markBroken }
}
