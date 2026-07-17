import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'

/**
 * Contenedor del detalle: panel flotante en escritorio,
 * bottom sheet en celular (vía CSS).
 */
type Props = {
  open: boolean
  children: ReactNode
  onClose?: () => void
}

export function MobileBottomSheet({ open, children, onClose }: Props) {
  const [expanded, setExpanded] = useState(false)
  const sheetRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!onClose) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function handlePointerDown(e: React.PointerEvent) {
    const target = e.target as HTMLElement
    if (target.closest('.detail-close') || target.closest('.detail-tabs')) return
    const rect = sheetRef.current?.getBoundingClientRect()
    if (rect && e.clientY < rect.top + 36) {
      setExpanded((v) => !v)
    }
  }

  if (!open) return null

  return (
    <div className={`sheet open ${expanded ? 'expanded' : ''}`} ref={sheetRef} onPointerDown={handlePointerDown}>
      {children}
    </div>
  )
}
