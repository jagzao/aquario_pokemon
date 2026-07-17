import { Info } from 'lucide-react'
import { AVAILABLE_COUNT, ROSTER } from '../../data/pokemon'

type Props = { onOpenCredits: () => void }

export function AppHeader({ onOpenCredits }: Props) {
  return (
    <header className="app-header">
      <div>
        <h1>Acuario Virtual</h1>
        <p className="app-subtitle">Explora criaturas acuáticas en 3D</p>
      </div>
      <div className="app-header-right">
        <span className="app-counter">
          {AVAILABLE_COUNT} de {ROSTER.length} Pokémon disponibles en el MVP
        </span>
        <span className="app-tag">Proyecto escolar no oficial</span>
        <button className="icon-button" onClick={onOpenCredits} aria-label="Créditos y licencias">
          <Info size={18} />
        </button>
      </div>
    </header>
  )
}
