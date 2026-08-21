import { useMemo, useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { AQUARIUM_BOUNDS } from '../../data/pokemon'

type Props = { count: number; reducedMotion: boolean }

export function BubbleParticles({ count, reducedMotion }: Props) {
  // ponytail: Points por default tiene raycast con threshold 1 unidad, capta
  // clicks del usuario y bloquea selección de Pokémon tras bubbles. Desactivado.
  const pointsRef = useRef<THREE.Points>(null)
  useEffect(() => {
    if (pointsRef.current) pointsRef.current.raycast = () => {}
  }, [])

  const { positions, speeds, sizes } = useMemo(() => {
    let seed = 0x9e3779b9 ^ count
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const positions = new Float32Array(count * 3)
    const speeds = new Float32Array(count)
    const sizes = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() * 2 - 1) * AQUARIUM_BOUNDS.x
      positions[i * 3 + 1] = -2.4 + rand() * (AQUARIUM_BOUNDS.y + 2.4)
      positions[i * 3 + 2] = (rand() * 2 - 1) * AQUARIUM_BOUNDS.z
      speeds[i] = 0.25 + rand() * 0.55
      sizes[i] = 0.04 + rand() * 0.08
    }
    return { positions, speeds, sizes }
  }, [count])

  useFrame((_, delta) => {
    const points = pointsRef.current
    if (!points) return
    const pos = points.geometry.attributes.position as THREE.BufferAttribute
    const factor = reducedMotion ? 0.4 : 1
    for (let i = 0; i < count; i++) {
      let y = pos.getY(i) + speeds[i] * factor * delta
      let x = pos.getX(i) + Math.sin(i + y * 0.7) * 0.01 * factor
      if (y > AQUARIUM_BOUNDS.y) {
        y = -2.4
        x = (Math.random() * 2 - 1) * AQUARIUM_BOUNDS.x
        pos.setZ(i, (Math.random() * 2 - 1) * AQUARIUM_BOUNDS.z)
      }
      pos.setY(i, y)
      pos.setX(i, x)
    }
    pos.needsUpdate = true
  })

  // ponytail: shader mínimo para que pointsMaterial respete el atributo `size`
  // por-vértice (pointsMaterial nativo lo ignora). Upgrade: pasar a drei <Points>.
  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uColor: { value: new THREE.Color('#a8ecff') },
        uOpacity: { value: 0.55 },
      },
      vertexShader: /* glsl */ `
        attribute float size;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vAlpha = clamp(size / 0.12, 0.45, 1.0);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * (300.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vAlpha;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float r = length(uv);
          if (r > 0.5) discard;
          // Borde más luminoso (burbuja) + centro translúcido.
          float rim = smoothstep(0.5, 0.32, r);
          float core = smoothstep(0.25, 0.0, r) * 0.4;
          float a = (rim * 0.7 + core) * uOpacity * vAlpha;
          gl_FragColor = vec4(uColor, a);
        }
      `,
    })
  }, [])

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-size" args={[sizes, 1]} />
      </bufferGeometry>
      <primitive object={material} attach="material" />
    </points>
  )
}
