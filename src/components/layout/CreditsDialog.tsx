import { X } from 'lucide-react'
import { LEGAL_NOTICE, MODEL_LICENSES } from '../../data/modelLicenses'
import type { LiveRosterEntry } from '../../types/pokemon'

export function CreditsDialog({ onClose, roster }: { onClose: () => void; roster: LiveRosterEntry[] }) {
  return (
    <div className="dialog-backdrop" onClick={onClose} role="presentation">
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Créditos"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="detail-close" onClick={onClose} aria-label="Cerrar créditos">
          <X size={20} />
        </button>
        <h2>Créditos y licencias</h2>
        <p className="legal-notice">{LEGAL_NOTICE}</p>

        <h3>Modelos 3D</h3>
        <ul className="license-list">
          {MODEL_LICENSES.map((m) => (
            <li key={m.id}>
              <strong>{m.name}</strong> — autor: {m.author} · licencia: {m.license} · fuente:{' '}
              {m.sourceUrl.startsWith('http') ? (
                <a href={m.sourceUrl} target="_blank" rel="noreferrer noopener">
                  {m.source}
                </a>
              ) : (
                m.source
              )}
              {m.modified && <em> · {m.modifications.join(', ')}</em>}
            </li>
          ))}
        </ul>

        <h3>Pokémon del acuario</h3>
        <ul className="roster-list">
          {roster.map((r) => (
            <li key={r.name} className={r.available ? '' : 'roster-soon'}>
              {r.name}
              {!r.available && <span> · próximamente</span>}
            </li>
          ))}
        </ul>

      </div>
    </div>
  )
}
