import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { PokemonData } from '../../types/pokemon'

const STAT_LABELS: [keyof PokemonData['stats'], string][] = [
  ['hp', 'PS'],
  ['attack', 'Ataque'],
  ['defense', 'Defensa'],
  ['specialAttack', 'At. Esp.'],
  ['specialDefense', 'Def. Esp.'],
  ['speed', 'Velocidad'],
]

const MAX_STAT = 160

const TYPE_COLORS: Record<string, string> = {
  Agua: 'var(--type-water)',
  Volador: 'var(--type-flying)',
}

export function PokemonDetail({ pokemon, onClose }: { pokemon: PokemonData; onClose: () => void }) {
  const [tab, setTab] = useState<'info' | 'stats'>('info')
  const panelRef = useRef<HTMLDivElement>(null)
  const [animateStats, setAnimateStats] = useState(false)

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    const id = requestAnimationFrame(() => setAnimateStats(true))
    return () => cancelAnimationFrame(id)
  }, [tab])

  const primaryType = pokemon.types[0] ?? 'Agua'
  const accent = TYPE_COLORS[primaryType] ?? 'var(--primary)'

  return (
    <aside
      ref={panelRef}
      className="sheet-inner"
      role="complementary"
      aria-label={`Detalle de ${pokemon.name}`}
    >
      <div className="detail-handle" aria-hidden="true" />
      <button
        className="detail-close"
        type="button"
        onClick={onClose}
        onPointerDown={(e) => e.stopPropagation()}
        aria-label="Cerrar detalle"
      >
        <X size={20} />
      </button>

      <div className="detail-header-wrap">
        <header className="detail-header">
          <span className="detail-number">N.º {String(pokemon.number).padStart(3, '0')}</span>
          <h2>{pokemon.name}</h2>
          <p className="detail-category">{pokemon.category}</p>
          <div className="detail-types">
            {pokemon.types.map((t) => (
              <span key={t} className={`type-chip type-${t.toLowerCase()}`}>
                {t}
              </span>
            ))}
          </div>
        </header>
      </div>

      <div className="detail-content">
        <div className="detail-tabs" role="tablist" aria-label="Secciones del detalle">
          <button
            role="tab"
            aria-selected={tab === 'info'}
            className={`detail-tab ${tab === 'info' ? 'active' : ''}`}
            onClick={() => setTab('info')}
          >
            Información
          </button>
          <button
            role="tab"
            aria-selected={tab === 'stats'}
            className={`detail-tab ${tab === 'stats' ? 'active' : ''}`}
            onClick={() => setTab('stats')}
          >
            Estadísticas
          </button>
        </div>

        {tab === 'info' && (
          <section aria-label="Información">
            <p className="detail-description">{pokemon.description}</p>
            <div className="detail-extra">
              <p><strong>Categoría:</strong> {pokemon.category}</p>
              <p><strong>Tipo:</strong> {pokemon.types.join(', ')}</p>
            </div>
          </section>
        )}

        {tab === 'stats' && (
          <section aria-label="Estadísticas">
            <h3 className="detail-section-title">Base</h3>
            {STAT_LABELS.map(([key, label]) => (
              <div key={key} className={`stat-row ${animateStats ? 'in-view' : ''}`}>
                <span className="stat-label">{label}</span>
                <div className="stat-bar">
                  <div
                    className="stat-fill"
                    style={{
                      '--stat-width': `${(pokemon.stats[key] / MAX_STAT) * 100}%`,
                      background: `linear-gradient(90deg, ${accent}, var(--primary))`,
                    } as React.CSSProperties}
                  />
                </div>
                <span className="stat-value">{pokemon.stats[key]}</span>
              </div>
            ))}
          </section>
        )}
      </div>
    </aside>
  )
}
