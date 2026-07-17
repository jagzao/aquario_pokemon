import type { ReactNode } from 'react'

/**
 * Contenedor del detalle: panel lateral en escritorio,
 * bottom sheet en celular (vía CSS).
 */
export function MobileBottomSheet({ open, children }: { open: boolean; children: ReactNode }) {
  if (!open) return null
  return <div className="sheet">{children}</div>
}
