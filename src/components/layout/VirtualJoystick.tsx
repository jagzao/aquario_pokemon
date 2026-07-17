import { useRef } from 'react'
import { worldState } from '../../behaviors/worldState'

const RADIUS = 44

/** Joystick táctil: escribe en worldState.joystick, leído por TunnelCameraController. */
export function VirtualJoystick() {
  const baseRef = useRef<HTMLDivElement>(null)
  const knobRef = useRef<HTMLDivElement>(null)
  const activeId = useRef<number | null>(null)

  const setKnob = (dx: number, dy: number) => {
    if (knobRef.current) knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`
  }

  const update = (e: React.PointerEvent) => {
    const base = baseRef.current
    if (!base) return
    const rect = base.getBoundingClientRect()
    let dx = e.clientX - (rect.left + rect.width / 2)
    let dy = e.clientY - (rect.top + rect.height / 2)
    const len = Math.hypot(dx, dy)
    if (len > RADIUS) {
      dx = (dx / len) * RADIUS
      dy = (dy / len) * RADIUS
    }
    worldState.joystick.x = dx / RADIUS
    worldState.joystick.y = dy / RADIUS
    setKnob(dx, dy)
  }

  const release = () => {
    activeId.current = null
    worldState.joystick.x = 0
    worldState.joystick.y = 0
    setKnob(0, 0)
  }

  return (
    <div
      ref={baseRef}
      className="joystick"
      data-testid="joystick"
      aria-label="Joystick de movimiento"
      role="application"
      onPointerDown={(e) => {
        activeId.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        update(e)
      }}
      onPointerMove={(e) => {
        if (activeId.current === e.pointerId) update(e)
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <div ref={knobRef} className="joystick-knob" />
    </div>
  )
}
