import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import {
  TUNNEL_CURVE,
  TUNNEL_LENGTH,
  EYE_HEIGHT,
  TOUR_T_MIN,
  TOUR_T_MAX,
} from '../../behaviors/tunnelPath'
import { worldState, type TunnelMode } from '../../behaviors/worldState'

type Props = {
  mode: TunnelMode
  paused: boolean
  followId: string | null
  restartKey: number
  reducedMotion: boolean
  pokemonRefs: React.RefObject<Map<string, React.RefObject<THREE.Group | null>>>
  onTourEnd: () => void
}

const TOUR_SPEED = 0.34 // m/s
const EXPLORE_SPEED = 1.15
const LOOK_SENSITIVITY = 0.0042
const MAX_PITCH = 1.15
const MAX_LATERAL = 0.4

const FOLLOW_OFFSETS: Record<string, THREE.Vector3> = {
  gyarados: new THREE.Vector3(3.2, 1.6, 3.2),
  default: new THREE.Vector3(1.9, 0.9, 1.9),
}

const tmpPos = new THREE.Vector3()
const tmpTan = new THREE.Vector3()
const tmpTarget = new THREE.Vector3()

export function TunnelCameraController({
  mode,
  paused,
  followId,
  restartKey,
  reducedMotion,
  pokemonRefs,
  onTourEnd,
}: Props) {
  const gl = useThree((s) => s.gl)
  const t = useRef(0.03)
  const speed = useRef(0)
  const lateral = useRef(0)
  const yaw = useRef(0)
  const pitch = useRef(0)
  const baseYaw = useRef<number | null>(null)
  const keys = useRef(new Set<string>())
  const tourEndedRef = useRef(false)

  useEffect(() => {
    t.current = 0.03
    yaw.current = 0
    pitch.current = 0
    lateral.current = 0
    baseYaw.current = null
    tourEndedRef.current = false
  }, [restartKey])

  useEffect(() => {
    tourEndedRef.current = false
  }, [mode])

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'BUTTON'].includes(e.target.tagName)) return
      keys.current.add(e.key.toLowerCase())
    }
    const upKey = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase())
    const blur = () => keys.current.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', upKey)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', upKey)
      window.removeEventListener('blur', blur)
    }
  }, [])

  // Mirar alrededor con drag (mouse o touch) sobre el canvas.
  useEffect(() => {
    const el = gl.domElement
    let dragging = false
    let lastX = 0
    let lastY = 0
    const onDown = (e: PointerEvent) => {
      dragging = true
      lastX = e.clientX
      lastY = e.clientY
    }
    const onMove = (e: PointerEvent) => {
      if (!dragging) return
      const sens = reducedMotion ? LOOK_SENSITIVITY * 0.5 : LOOK_SENSITIVITY
      yaw.current -= (e.clientX - lastX) * sens
      pitch.current = THREE.MathUtils.clamp(pitch.current - (e.clientY - lastY) * sens, -MAX_PITCH, MAX_PITCH)
      lastX = e.clientX
      lastY = e.clientY
    }
    const onUp = () => {
      dragging = false
    }
    el.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [gl, reducedMotion])

  useFrame((frame, delta) => {
    const camera = frame.camera
    // Modo seguimiento: cámara fuera del túnel siguiendo a la criatura.
    if (mode === 'follow' && followId) {
      const ref = pokemonRefs.current?.get(followId)?.current
      if (ref) {
        ref.getWorldPosition(tmpTarget)
        const offset = FOLLOW_OFFSETS[followId] ?? FOLLOW_OFFSETS.default
        tmpPos.copy(tmpTarget).add(offset)
        const damp = reducedMotion ? 1.2 : 2.2
        camera.position.x = THREE.MathUtils.damp(camera.position.x, tmpPos.x, damp, delta)
        camera.position.y = THREE.MathUtils.damp(camera.position.y, tmpPos.y, damp, delta)
        camera.position.z = THREE.MathUtils.damp(camera.position.z, tmpPos.z, damp, delta)
        camera.lookAt(tmpTarget)
        worldState.cameraPos.copy(camera.position)
        return
      }
    }

    // Velocidad objetivo con easing.
    let targetSpeed = 0
    if (!paused) {
      if (mode === 'tour') {
        targetSpeed = reducedMotion ? TOUR_SPEED * 0.65 : TOUR_SPEED
        if (tourEndedRef.current) targetSpeed = 0
      } else if (mode === 'explore') {
        const k = keys.current
        let forward = 0
        if (k.has('w') || k.has('arrowup')) forward += 1
        if (k.has('s') || k.has('arrowdown')) forward -= 1
        forward += -worldState.joystick.y
        forward = THREE.MathUtils.clamp(forward, -1, 1)
        const boost = k.has('shift') ? 1.5 : 1
        targetSpeed = forward * EXPLORE_SPEED * boost * (reducedMotion ? 0.6 : 1)
      }
    }
    speed.current = THREE.MathUtils.damp(speed.current, targetSpeed, 2.8, delta)
    t.current = THREE.MathUtils.clamp(t.current + (speed.current * delta) / TUNNEL_LENGTH, TOUR_T_MIN, TOUR_T_MAX)

    if (mode === 'tour' && !tourEndedRef.current && t.current >= TOUR_T_MAX - 0.001) {
      tourEndedRef.current = true
      onTourEnd()
    }

    // Offset lateral limitado (A/D o joystick X).
    let lateralTarget = 0
    if (mode === 'explore' && !paused) {
      const k = keys.current
      let side = 0
      if (k.has('d') || k.has('arrowright')) side += 1
      if (k.has('a') || k.has('arrowleft')) side -= 1
      side += worldState.joystick.x
      lateralTarget = THREE.MathUtils.clamp(side, -1, 1) * MAX_LATERAL
    }
    lateral.current = THREE.MathUtils.damp(lateral.current, lateralTarget, 3, delta)

    TUNNEL_CURVE.getPointAt(t.current, tmpPos)
    TUNNEL_CURVE.getTangentAt(t.current, tmpTan)
    tmpTan.y = 0
    tmpTan.normalize()
    const rx = tmpTan.z
    const rz = -tmpTan.x

    camera.position.set(tmpPos.x + rx * lateral.current, tmpPos.y + EYE_HEIGHT, tmpPos.z + rz * lateral.current)

    // Orientación: yaw base siguiendo la tangente + mirada libre del usuario.
    const targetYaw = Math.atan2(-tmpTan.x, -tmpTan.z)
    if (baseYaw.current === null) baseYaw.current = targetYaw
    let diff = targetYaw - baseYaw.current
    while (diff > Math.PI) diff -= Math.PI * 2
    while (diff < -Math.PI) diff += Math.PI * 2
    baseYaw.current += diff * Math.min(1, 2.2 * delta)

    camera.rotation.order = 'YXZ'
    camera.rotation.set(pitch.current, baseYaw.current + yaw.current, 0)

    worldState.cameraT = t.current
    worldState.cameraPos.copy(camera.position)
  })

  return null
}
