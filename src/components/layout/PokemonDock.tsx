import { useEffect, useRef } from 'react'
import type { LiveRosterEntry } from '../../types/pokemon'

type Props = {
  roster: LiveRosterEntry[]
  selectedId: string | null
  onSelect: (id: string) => void
}

/**
 * Dock inferior tipo macOS. Magnification por CSS puro:
 *  - item:hover → escala 1.35 + zoom interno imagen
 *  - item.active → escala 1.18 + ring cian
 *  - hover y active son aditivos (selected+hover = 1.35×1.05)
 * Evita leer refs durante render (React Compiler safe).
 * Si existe /images/pokemon/{id}.{jpg|webp|png} se usa esa imagen; si no,
 * inicial sobre gradiente determinístico por id.
 */
function avatarGradient(id: string): string {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  const hue1 = h % 360
  const hue2 = (hue1 + 40) % 360
  return `linear-gradient(135deg, hsl(${hue1} 65% 45%), hsl(${hue2} 70% 35%))`
}

// Carga en build-time las imágenes del dock desde src/assets/dock/.
// ponytail: glob relativo a este archivo (no /public — Vite no procesa /public).
const avatarModules = import.meta.glob<{ default: string }>('../../assets/dock/*.{jpg,webp,png}', {
  eager: true,
})

function avatarUrl(id: string): string | null {
  for (const key of Object.keys(avatarModules)) {
    const base = key.split('/').pop() ?? ''
    if (base.startsWith(`${id}.`)) return avatarModules[key].default
  }
  return null
}

export function PokemonDock({ roster, selectedId, onSelect }: Props) {
  const scrollerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller || !selectedId) return
    const item = scroller.querySelector<HTMLElement>(`[data-id="${selectedId}"]`)
    if (!item) return
    const target = item.offsetLeft - (scroller.clientWidth - item.clientWidth) / 2
    scroller.scrollTo({ left: target, behavior: 'smooth' })
  }, [selectedId])

  return (
    <nav className="dock" aria-label="Seleccionar criatura">
      <div className="dock-scroller" ref={scrollerRef}>
        {roster.map((r) => {
          const id = r.name.toLowerCase()
          const active = selectedId === id
          const url = avatarUrl(id)
          return (
            <button
              key={r.name}
              data-id={id}
              className={`dock-item ${active ? 'active' : ''} ${r.available ? '' : 'disabled'}`}
              onClick={() => r.available && onSelect(id)}
              disabled={!r.available}
              aria-label={r.available ? `Seleccionar ${r.name}` : `${r.name} próximamente`}
              aria-pressed={active}
            >
              <span
                className={`dock-avatar ${url ? 'has-image' : ''}`}
                style={{ background: url ? undefined : avatarGradient(id) }}
              >
                {url ? (
                  <img src={url} alt="" className="dock-avatar-img" draggable={false} />
                ) : (
                  <span className="dock-initial">{r.name.charAt(0)}</span>
                )}
                {!r.available && <span className="dock-soon-overlay" aria-hidden="true" />}
              </span>
              <span className="dock-name">{r.name}</span>
              {!r.available && <span className="dock-soon">próx.</span>}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
