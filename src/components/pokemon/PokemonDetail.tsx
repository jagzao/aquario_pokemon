import { X } from 'lucide-react'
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

export function PokemonDetail({ pokemon, onClose }: { pokemon: PokemonData; onClose: () => void }) {
  return (
    <aside className="detail-panel" aria-label={`Detalle de ${pokemon.name}`}>
      <div className="detail-handle" aria-hidden="true" />
      <button className="detail-close" onClick={onClose} aria-label="Cerrar detalle">
        <X size={20} />
      </button>
      <div className="detail-content">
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

        <p className="detail-description">{pokemon.description}</p>

        <section aria-label="Estadísticas">
          <h3>Estadísticas</h3>
          {STAT_LABELS.map(([key, label]) => (
            <div key={key} className="stat-row">
              <span className="stat-label">{label}</span>
              <div className="stat-bar">
                <div className="stat-fill" style={{ width: `${(pokemon.stats[key] / MAX_STAT) * 100}%` }} />
              </div>
              <span className="stat-value">{pokemon.stats[key]}</span>
            </div>
          ))}
        </section>

        <footer className="detail-footer">
          <span className="detail-badge">✓ Seleccionado</span>
          <span className="detail-model-note">Modelo 3D interactivo</span>
        </footer>
      </div>
    </aside>
  )
}
