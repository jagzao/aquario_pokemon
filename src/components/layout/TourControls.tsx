import { useState } from 'react'
import { Pause, Play, RotateCcw, Compass, Route, Fish, Eye, Undo2, MapPin } from 'lucide-react'
import { HOTSPOTS } from '../tunnel/TunnelHotspots'
import { POKEMON_LIST } from '../../data/pokemon'
import type { TunnelMode } from '../../behaviors/worldState'

type Props = {
  mode: TunnelMode
  paused: boolean
  tourEnded: boolean
  feedReady: boolean
  onTogglePause: () => void
  onRestart: () => void
  onSetMode: (mode: 'tour' | 'explore') => void
  onFeed: () => void
  onFollow: (id: string) => void
  onBackToTunnel: () => void
  onOpenHotspot: (id: string) => void
}

export function TourControls({
  mode,
  paused,
  tourEnded,
  feedReady,
  onTogglePause,
  onRestart,
  onSetMode,
  onFeed,
  onFollow,
  onBackToTunnel,
  onOpenHotspot,
}: Props) {
  const [submenu, setSubmenu] = useState<'follow' | 'spots' | null>(null)

  if (mode === 'follow') {
    return (
      <div className="tour-controls" role="toolbar" aria-label="Controles del recorrido">
        <button className="pill-button primary" onClick={onBackToTunnel} aria-label="Volver al túnel">
          <Undo2 size={16} />
          <span>Volver al túnel</span>
        </button>
      </div>
    )
  }

  return (
    <div className="tour-controls" role="toolbar" aria-label="Controles del recorrido">
      {submenu === 'follow' && (
        <div className="subrow" role="group" aria-label="Seguir criatura">
          {POKEMON_LIST.map((p) => (
            <button
              key={p.id}
              className="pill-button"
              onClick={() => {
                setSubmenu(null)
                onFollow(p.id)
              }}
              aria-label={`Seguir a ${p.name}`}
            >
              {p.name}
            </button>
          ))}
        </div>
      )}

      {submenu === 'spots' && (
        <div className="subrow" role="group" aria-label="Puntos de interés">
          {HOTSPOTS.map((h) => (
            <button
              key={h.id}
              className="pill-button"
              onClick={() => {
                setSubmenu(null)
                onOpenHotspot(h.id)
              }}
              aria-label={`Punto de interés: ${h.title}`}
            >
              {h.title}
            </button>
          ))}
        </div>
      )}

      <div className="tour-controls-row">
        {mode === 'tour' && !tourEnded && (
          <button className="pill-button" onClick={onTogglePause} aria-label={paused ? 'Reanudar recorrido' : 'Pausar recorrido'}>
            {paused ? <Play size={16} /> : <Pause size={16} />}
            <span>{paused ? 'Reanudar' : 'Pausar'}</span>
          </button>
        )}

        <button className="pill-button" onClick={onRestart} aria-label="Reiniciar recorrido">
          <RotateCcw size={16} />
          <span>Reiniciar</span>
        </button>

        {mode === 'tour' ? (
          <button className="pill-button" onClick={() => onSetMode('explore')} aria-label="Cambiar a exploración libre">
            <Compass size={16} />
            <span>Explorar</span>
          </button>
        ) : (
          <button className="pill-button" onClick={() => onSetMode('tour')} aria-label="Volver al recorrido guiado">
            <Route size={16} />
            <span>Tour</span>
          </button>
        )}

        <button className="pill-button" onClick={onFeed} disabled={!feedReady} aria-label="Alimentar criaturas">
          <Fish size={16} />
          <span>Alimentar</span>
        </button>

        <button
          className={`pill-button ${submenu === 'follow' ? 'active' : ''}`}
          onClick={() => setSubmenu(submenu === 'follow' ? null : 'follow')}
          aria-expanded={submenu === 'follow'}
          aria-label="Seguir criatura"
        >
          <Eye size={16} />
          <span>Seguir</span>
        </button>

        <button
          className={`pill-button ${submenu === 'spots' ? 'active' : ''}`}
          onClick={() => setSubmenu(submenu === 'spots' ? null : 'spots')}
          aria-expanded={submenu === 'spots'}
          aria-label="Puntos de interés"
        >
          <MapPin size={16} />
          <span>Puntos</span>
        </button>
      </div>
    </div>
  )
}
