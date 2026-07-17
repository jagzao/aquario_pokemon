import { useEffect, useState } from 'react'
import { useProgress } from '@react-three/drei'
import { POKEMON_LIST } from '../../data/pokemon'

const BUBBLES = Array.from({ length: 12 }, (_, i) => ({
  left: `${(i * 8.7) % 100}%`,
  size: `${0.4 + (i % 3) * 0.25}rem`,
  delay: `${(i * 0.7) % 5}s`,
  duration: `${6 + (i % 4) * 1.5}s`,
}))

export function LoadingExperience() {
  const { progress, loaded, total } = useProgress()
  const [hidden, setHidden] = useState(false)

  const asset = loaded > 0
    ? (() => {
        const p = POKEMON_LIST.find((_, i) => i === (loaded - 1) % POKEMON_LIST.length)
        return p ? `Cargando a ${p.name}…` : 'Preparando el ecosistema'
      })()
    : 'Preparando el ecosistema'

  useEffect(() => {
    if (progress >= 99 && loaded >= total) {
      const t = setTimeout(() => setHidden(true), 400)
      return () => clearTimeout(t)
    }
  }, [progress, loaded, total])

  return (
    <div className={`loading-screen ${hidden ? 'hidden' : ''}`} aria-live="polite" role="status">
      <div className="loading-bubbles" aria-hidden="true">
        {BUBBLES.map((b, i) => (
          <div
            key={i}
            className="loading-bubble"
            style={{
              left: b.left,
              width: b.size,
              height: b.size,
              animationDelay: b.delay,
              animationDuration: b.duration,
            }}
          />
        ))}
      </div>
      <h1 className="loading-title">Acuario Virtual</h1>
      <p className="loading-subtitle">Preparando el ecosistema</p>
      <div className="loading-bar" aria-hidden="true">
        <div className="loading-fill" style={{ width: `${Math.min(100, progress)}%` }} />
      </div>
      <p className="loading-percent">{Math.round(progress)}%</p>
      <p className="loading-asset">{asset}</p>
    </div>
  )
}
