import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/**
 * Animación procedural de huesos para modelos LEVEL_B (skeleton sin clips).
 * Squirtle y Psyduck no traen animaciones; se remo/patalea con oscilaciones
 * suaves sobre la pose base. Ver docs/POKEMON_MODEL_AUDIT.md.
 */

type BonePattern = {
  /** Subcadena del nombre del hueso (se excluyen los huesos End*). */
  match: string
  axis: 'x' | 'y' | 'z'
  amplitude: number
  frequency: number
  phase: number
}

const PATTERNS: Record<string, BonePattern[]> = {
  squirtle: [
    { match: 'LArm_', axis: 'x', amplitude: 0.4, frequency: 2.2, phase: 0 },
    { match: 'RArm_', axis: 'x', amplitude: 0.4, frequency: 2.2, phase: Math.PI },
    { match: 'LThigh_', axis: 'x', amplitude: 0.3, frequency: 2.2, phase: Math.PI },
    { match: 'RThigh_', axis: 'x', amplitude: 0.3, frequency: 2.2, phase: 0 },
    { match: 'Tail1_', axis: 'y', amplitude: 0.22, frequency: 1.6, phase: 0.5 },
    { match: 'Head_', axis: 'x', amplitude: 0.07, frequency: 1.1, phase: 0 },
  ],
  psyduck: [
    { match: 'LArm_', axis: 'x', amplitude: 0.35, frequency: 1.8, phase: 0 },
    { match: 'RArm_', axis: 'x', amplitude: 0.35, frequency: 1.8, phase: Math.PI },
    { match: 'LThigh_', axis: 'x', amplitude: 0.4, frequency: 2.4, phase: Math.PI },
    { match: 'RThigh_', axis: 'x', amplitude: 0.4, frequency: 2.4, phase: 0 },
    { match: 'Tail1_', axis: 'y', amplitude: 0.18, frequency: 1.4, phase: 0.3 },
    { match: 'Head_', axis: 'z', amplitude: 0.06, frequency: 0.9, phase: 0 },
  ],
}

type AnimatedBone = {
  bone: THREE.Bone
  base: THREE.Quaternion
  pattern: BonePattern
}

const AXES = {
  x: new THREE.Vector3(1, 0, 0),
  y: new THREE.Vector3(0, 1, 0),
  z: new THREE.Vector3(0, 0, 1),
}

const tmpQ = new THREE.Quaternion()

export function useProceduralBones(
  rootRef: React.RefObject<THREE.Group | null>,
  pokemonId: string,
  reducedMotion: boolean,
) {
  const bonesRef = useRef<AnimatedBone[] | null>(null)
  const patterns = PATTERNS[pokemonId]

  useFrame((state) => {
    if (!patterns) return
    const root = rootRef.current
    if (!root) return

    if (!bonesRef.current) {
      const found: AnimatedBone[] = []
      root.traverse((child) => {
        if (!(child as THREE.Bone).isBone || child.name.includes('End')) return
        const pattern = patterns.find((p) => child.name.includes(p.match))
        if (pattern) {
          found.push({ bone: child as THREE.Bone, base: child.quaternion.clone(), pattern })
        }
      })
      bonesRef.current = found
    }

    const t = state.clock.elapsedTime
    const scale = reducedMotion ? 0.35 : 1
    for (const { bone, base, pattern } of bonesRef.current) {
      const angle = Math.sin(t * pattern.frequency + pattern.phase) * pattern.amplitude * scale
      tmpQ.setFromAxisAngle(AXES[pattern.axis], angle)
      bone.quaternion.copy(base).multiply(tmpQ)
    }
  })
}
