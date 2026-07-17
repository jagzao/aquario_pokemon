import { X } from 'lucide-react'
import type { Hotspot } from '../tunnel/TunnelHotspots'

type Props = {
  hotspot: Hotspot
  onClose: () => void
}

export function HotspotCard({ hotspot, onClose }: Props) {
  return (
    <div className="hotspot-card" role="dialog" aria-label={`Punto de interés: ${hotspot.title}`}>
      <div className="hotspot-card-header">
        <h3>{hotspot.title}</h3>
        <button className="detail-close" onClick={onClose} aria-label="Cerrar punto de interés">
          <X size={16} />
        </button>
      </div>
      <p>{hotspot.text}</p>
    </div>
  )
}
