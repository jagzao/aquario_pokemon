import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const MAX_POINTS = 10

/**
 * Trail de depuración DEV-only: esferas pequeñas que marcan las últimas ~1.5s de
 * posición del grupo. Permite verificar visualmente si la cara/hocico apunta en la
 * misma dirección que el trail (nado de frente) o en sentido opuesto (nado de cola).
 * Mismo patrón de gating que DevFallbackMarker en PokemonModel.tsx.
 */
export function useTrail(groupRef: React.RefObject<THREE.Group | null>, id: string) {
  const buffer = useRef<THREE.Vector3[]>([])
  const spheresRef = useRef<THREE.Group | null>(null)

  const geometry = useMemo(() => new THREE.SphereGeometry(0.04, 8, 8), [])
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ff4ecd',
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    [],
  )

  useFrame(() => {
    if (!import.meta.env.DEV) {
      if (spheresRef.current) spheresRef.current.visible = false
      return
    }
    const group = groupRef.current
    if (!group) return

    // Guardar muestra con timestamp.
    buffer.current.push(group.position.clone())
    if (buffer.current.length > MAX_POINTS) buffer.current.shift()

    const parent = group.parent
    if (!parent) return

    if (!spheresRef.current) {
      const g = new THREE.Group()
      g.name = `${id}-trail`
      for (let i = 0; i < MAX_POINTS; i++) {
        const mesh = new THREE.Mesh(geometry, material.clone())
        mesh.visible = false
        g.add(mesh)
      }
      spheresRef.current = g
      parent.add(g)
    }

    const g = spheresRef.current
    g.children.forEach((mesh, i) => {
      const m = mesh as THREE.Mesh
      const point = buffer.current[i]
      if (point) {
        m.position.copy(point)
        m.visible = true
        const mat = m.material as THREE.MeshBasicMaterial
        mat.opacity = 0.15 + (i / (MAX_POINTS - 1)) * 0.5
      } else {
        m.visible = false
      }
    })
  })
}
