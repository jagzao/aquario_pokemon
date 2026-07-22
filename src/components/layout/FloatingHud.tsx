import { useEffect, useRef } from 'react'
import { Info, Download } from 'lucide-react'
import type { LiveRosterEntry } from '../../types/pokemon'

export type HudProps = {
  onOpenCredits: () => void
  installAvailable: boolean
  onInstall: () => void
  roster: LiveRosterEntry[]
  availableCount: number
}

export function FloatingHud({
  onOpenCredits,
  installAvailable,
  onInstall,
  roster,
  availableCount,
}: HudProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') (document.activeElement as HTMLElement | null)?.blur?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <header className="hud" aria-label="Acuario Virtual">
      <div className="hud-brand" title="Acuario Virtual · Explora criaturas acuáticas en 3D">
        <span className="hud-status" aria-hidden="true" />
        <div>
          <h1>Acuario Virtual</h1>
          <span className="subtitle">Explora criaturas acuáticas en 3D</span>
        </div>
      </div>

      <div className="hud-actions" ref={containerRef}>
        <span className="hud-counter" aria-label="Pokémon disponibles">
          {availableCount} / {roster.length}
        </span>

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
      </div>
    </header>
  )
}
