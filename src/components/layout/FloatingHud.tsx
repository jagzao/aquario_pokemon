import { useEffect, useRef, useState } from 'react'
import { Info, Volume2, VolumeX, Download, ChevronDown, ChevronUp } from 'lucide-react'
import { AVAILABLE_COUNT, ROSTER } from '../../data/pokemon'
import type { TunnelMode } from '../../behaviors/worldState'

export type HudProps = {
  mode: TunnelMode
  onOpenCredits: () => void
  onToggleAudio: () => void
  audioEnabled: boolean
  installAvailable: boolean
  onInstall: () => void
  selectedId: string | null
  onSelect: (id: string) => void
}

const MODE_LABELS: Record<TunnelMode, string> = {
  tour: 'Tour',
  explore: 'Explorar',
  follow: 'Siguiendo',
}

export function FloatingHud({
  mode,
  onOpenCredits,
  onToggleAudio,
  audioEnabled,
  installAvailable,
  onInstall,
  selectedId,
  onSelect,
}: HudProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    window.addEventListener('mousedown', onClick)
    return () => window.removeEventListener('mousedown', onClick)
  }, [])

  return (
    <header className="hud" aria-label="Acuario Virtual">
      <div className="hud-brand" title="Acuario Virtual · Explora criaturas acuáticas en 3D">
        <span className="hud-status" aria-hidden="true" />
        <div>
          <h1>Acuario Virtual</h1>
          <span className="subtitle">Recorrido submarino en túnel</span>
        </div>
        <span className="mode-chip" data-mode={mode} aria-label={`Modo actual: ${MODE_LABELS[mode]}`}>
          {MODE_LABELS[mode]}
        </span>
      </div>

      <div className="hud-actions" ref={menuRef}>
        <span className="hud-counter" aria-label="Pokémon disponibles">
          {AVAILABLE_COUNT} / {ROSTER.length}
        </span>

        <button
          className={`icon-button ${audioEnabled ? 'active' : ''}`}
          onClick={onToggleAudio}
          aria-label={audioEnabled ? 'Silenciar sonido ambiental' : 'Activar sonido ambiental'}
          title={audioEnabled ? 'Silenciar' : 'Sonido ambiental'}
        >
          {audioEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>

        <button
          className="icon-button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-haspopup="true"
          aria-label="Criaturas"
          title="Criaturas"
        >
          {menuOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        <button
          className="icon-button"
          onClick={onOpenCredits}
          aria-label="Créditos y licencias"
          title="Créditos"
        >
          <Info size={18} />
        </button>

        {installAvailable && (
          <button
            className="icon-button"
            onClick={onInstall}
            aria-label="Instalar aplicación"
            title="Instalar"
          >
            <Download size={18} />
          </button>
        )}

        <nav className={`roster-menu ${menuOpen ? 'open' : ''}`} aria-label="Seleccionar criatura">
          {ROSTER.map((r) => (
            <button
              key={r.name}
              className={`roster-item ${selectedId === r.name.toLowerCase() ? 'active' : ''}`}
              onClick={() => {
                if (r.available) onSelect(r.name.toLowerCase())
                setMenuOpen(false)
              }}
              disabled={!r.available}
              aria-label={r.available ? `Seleccionar ${r.name}` : `${r.name} próximamente`}
            >
              <span>{r.name}</span>
              {!r.available && <span className="soon">próx.</span>}
            </button>
          ))}
        </nav>
      </div>
    </header>
  )
}
