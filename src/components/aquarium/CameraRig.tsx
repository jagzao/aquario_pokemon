import { useRef, useState, useEffect, useCallback } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { POKEMON_LIST } from '../../data/pokemon'

type CameraState = 'intro' | 'idle' | 'focusing' | 'focused' | 'returning'

type Props = {
  selectedId: string | null
  reducedMotion: boolean
}

const INTRO_START = new THREE.Vector3(0, 0.8, 15.5)
const IDLE_POS = new THREE.Vector3(0, 1.2, 12)
const IDLE_TARGET = new THREE.Vector3(0, 0, 0)

type State = {
  phase: CameraState
  startTime: number
  idleTime: number
  lastInteraction: number
  fromPos: THREE.Vector3
  toPos: THREE.Vector3
  fromTarget: THREE.Vector3
  toTarget: THREE.Vector3
  currentTarget: THREE.Vector3
}

function createState(): State {
  return {
    phase: 'intro',
    startTime: 0,
    idleTime: 0,
    lastInteraction: 0,
    fromPos: INTRO_START.clone(),
    toPos: IDLE_POS.clone(),
    fromTarget: IDLE_TARGET.clone(),
    toTarget: IDLE_TARGET.clone(),
    currentTarget: IDLE_TARGET.clone(),
  }
}

export function CameraRig({ selectedId, reducedMotion }: Props) {
  const { camera } = useThree()
  const stateRef = useRef<State>(createState())
  const [phase, setPhase] = useState<CameraState>('intro')

  useEffect(() => {
    camera.position.copy(INTRO_START)
  }, [camera.position])

  const startTransition = useCallback(
    (
      nextPhase: CameraState,
      toPos: THREE.Vector3,
      toTarget: THREE.Vector3,
      fromPos?: THREE.Vector3,
      fromTargetArg?: THREE.Vector3,
    ) => {
      const s = stateRef.current
      s.phase = nextPhase
      setPhase(nextPhase)
      s.startTime = performance.now()
      s.fromPos.copy(fromPos ?? camera.position)
      s.fromTarget.copy(fromTargetArg ?? s.currentTarget)
      s.toPos.copy(toPos)
      s.toTarget.copy(toTarget)
    },
    [camera.position],
  )

  useEffect(() => {
    const id = window.setTimeout(() => {
      startTransition('idle', IDLE_POS.clone(), IDLE_TARGET.clone(), INTRO_START.clone())
    }, 100)
    return () => window.clearTimeout(id)
  }, [startTransition])

  // Sync camera focus request via ref to avoid setState in effect warnings.
  const focusRequestRef = useRef<{ id: string | null; returning: boolean }>({ id: null, returning: false })
  useEffect(() => {
    focusRequestRef.current.id = selectedId
  }, [selectedId])

  useEffect(() => {
    if (phase === 'focused' || phase === 'focusing') {
      focusRequestRef.current.returning = true
    }
  }, [phase])

  useFrame((stateFrame, delta) => {
    const s = stateRef.current

    // Handle focus transitions inside useFrame to comply with React Hooks lint rules.
    if (focusRequestRef.current.id && s.phase !== 'focusing' && s.phase !== 'focused') {
      const id = focusRequestRef.current.id
      const pokemon = POKEMON_LIST.find((p) => p.id === id)
      if (pokemon) {
        const target = new THREE.Vector3(...pokemon.model.initialPosition)
        const offset = new THREE.Vector3(0, 0.5, 4.2)
        if (id === 'gyarados') offset.set(0, 0.6, 6.5)
        if (id === 'psyduck') offset.set(0, 0.3, 3.6)
        const focusPos = target.clone().add(offset)
        focusPos.x = THREE.MathUtils.clamp(focusPos.x, -5, 5)
        focusPos.y = THREE.MathUtils.clamp(focusPos.y, -1.5, 2.5)
        focusPos.z = THREE.MathUtils.clamp(focusPos.z, 4, 12)
        s.phase = 'focusing'
        setPhase('focusing')
        s.startTime = performance.now()
        s.fromPos.copy(stateFrame.camera.position)
        s.fromTarget.copy(s.currentTarget)
        s.toPos.copy(focusPos)
        s.toTarget.copy(target)
      }
      focusRequestRef.current.id = null
    } else if (focusRequestRef.current.returning && (s.phase === 'focused' || s.phase === 'focusing')) {
      s.phase = 'returning'
      setPhase('returning')
      s.startTime = performance.now()
      s.fromPos.copy(stateFrame.camera.position)
      s.fromTarget.copy(s.currentTarget)
      s.toPos.copy(IDLE_POS)
      s.toTarget.copy(IDLE_TARGET)
      focusRequestRef.current.returning = false
    }

    const now = performance.now()
    const elapsed = (now - s.startTime) / 1000

    if (s.phase === 'intro') return

    let t = 0
    if (s.phase === 'focusing') {
      t = Math.min(1, elapsed / 0.9)
    } else if (s.phase === 'returning') {
      t = Math.min(1, elapsed / 0.85)
    } else if (s.phase === 'idle') {
      t = 1
    }

    const eased = t < 1 ? 1 - Math.pow(1 - t, 3) : 1

    stateFrame.camera.position.lerpVectors(s.fromPos, s.toPos, eased)
    s.currentTarget.lerpVectors(s.fromTarget, s.toTarget, eased)

    const orbit = stateFrame.controls as unknown as { target?: THREE.Vector3; enabled?: boolean; update: () => void } | null
    if (orbit) {
      if (orbit.target) orbit.target.copy(s.currentTarget)
      orbit.enabled = s.phase === 'idle'
      orbit.update()
    }

    if (s.phase === 'focusing' && t >= 1) {
      s.phase = 'focused'
      setPhase('focused')
    } else if (s.phase === 'returning' && t >= 1) {
      s.phase = 'idle'
      setPhase('idle')
    }

    if (s.phase === 'idle') {
      s.idleTime += delta
      if (!reducedMotion && s.idleTime - s.lastInteraction > 6) {
        const autoAngle = (s.idleTime - s.lastInteraction - 6) * 0.02
        const radius = 12
        stateFrame.camera.position.x = Math.sin(autoAngle) * radius * 0.15
        stateFrame.camera.position.z = 12 - Math.cos(autoAngle) * radius * 0.05
      }
      if (!reducedMotion) {
        stateFrame.camera.position.y = THREE.MathUtils.damp(
          stateFrame.camera.position.y,
          IDLE_POS.y + Math.sin(s.idleTime * 0.35) * 0.06,
          1,
          delta,
        )
      }
    }
  })

  useEffect(() => {
    function mark() {
      const s = stateRef.current
      s.lastInteraction = s.idleTime
    }
    window.addEventListener('pointerdown', mark)
    return () => window.removeEventListener('pointerdown', mark)
  }, [])

  return null
}
