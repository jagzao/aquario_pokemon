import { useMemo } from 'react'
import * as THREE from 'three'
import { AQUARIUM_BOUNDS, FLOOR_Y } from '../../data/pokemon'

type Rock = { x: number; y: number; z: number; s: number; rot: number; layer: 0 | 1 | 2 }

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * 3 capas de rocks silhouette para dar profundidad:
 *   layer 0 = más lejos, más oscuro, más alto (horizonte)
 *   layer 1 = medio
 *   layer 2 = más cerca, sólo siluetas bajas tipo arrecife lejano
 */
function buildRocks(): Rock[] {
  const rand = mulberry32(7)
  const items: Rock[] = []
  // ponytail: todas las capas pegadas al piso (FLOOR_Y) para que lean como
  // arrecifes lejanos en la arena, no como piedras flotando en columna de agua.
  const layers: { z: number; count: number; sizeMin: number; sizeMax: number }[] = [
    { z: -AQUARIUM_BOUNDS.z - 1.2, count: 10, sizeMin: 1.2, sizeMax: 2.4 },
    { z: -AQUARIUM_BOUNDS.z - 0.4, count: 8, sizeMin: 0.7, sizeMax: 1.4 },
    { z: -AQUARIUM_BOUNDS.z + 0.4, count: 6, sizeMin: 0.4, sizeMax: 0.9 },
  ]
  layers.forEach((layer, layerIdx) => {
    for (let i = 0; i < layer.count; i++) {
      const rx = rand()
      const s = layer.sizeMin + rx * (layer.sizeMax - layer.sizeMin)
      items.push({
        x: (rx * 2 - 1) * (AQUARIUM_BOUNDS.x + 1),
        // y = piso + mitad de la altura de la piedra (base toca arena).
        y: FLOOR_Y + s * 0.35,
        z: layer.z + (rand() - 0.5) * 0.6,
        s,
        rot: rand() * Math.PI,
        layer: layerIdx as 0 | 1 | 2,
      })
    }
  })
  return items
}

/**
 * Gradiente vertical rico para el "cielo submarino". 4 paradas:
 *   top (superficie): cian brillante con glow
 *   high-mid: azul claro luminoso
 *   low-mid: azul medio
 *   bottom: azul abisal oscuro
 * Vertex colors en plano grande → no necesita textura ni shader propio.
 * Basic material sin lighting → siempre legible sin importar luces.
 */
function buildGradientGeometry() {
  const w = AQUARIUM_BOUNDS.x * 6
  const h = AQUARIUM_BOUNDS.y * 3.2
  const geo = new THREE.PlaneGeometry(w, h, 1, 24)
  const colors: number[] = []
  const glow = new THREE.Color('#7fd4ff') // cian brillante superficie
  const top = new THREE.Color('#2d7fb8') // azul claro luminoso
  const mid = new THREE.Color('#0a3a66') // azul medio
  const bot = new THREE.Color('#02142a') // azul abisal
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) // -h/2 .. +h/2
    const t = (y + h / 2) / h // 0 (bottom) .. 1 (top)
    let c: THREE.Color
    if (t > 0.85) {
      // Franja superior con glow cian: transición top → glow.
      const k = (t - 0.85) / 0.15
      c = top.clone().lerp(glow, k * k)
    } else if (t > 0.5) {
      c = mid.clone().lerp(top, (t - 0.5) * 2)
    } else {
      c = bot.clone().lerp(mid, t * 2)
    }
    colors.push(c.r, c.g, c.b)
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return geo
}

export function UnderwaterBackdrop() {
  const rocks = useMemo(() => buildRocks(), [])
  const gradGeo = useMemo(() => buildGradientGeometry(), [])
  const rockMats = useMemo(
    () => [
      new THREE.MeshStandardMaterial({ color: '#0a1c2c', roughness: 1, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: '#0e2438', roughness: 1, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: '#152e44', roughness: 1, flatShading: true }),
    ],
    [],
  )
  const gradMat = useMemo(
    () => new THREE.MeshBasicMaterial({ vertexColors: true, depthWrite: false, fog: false }),
    [],
  )

  return (
    <group>
      {/* Gradiente trasero: far Z, centrado vertical para que la franja luminosa
          quede arriba del acuario (cielo submarino). */}
      <mesh position={[0, 0.5, -AQUARIUM_BOUNDS.z - 4]} geometry={gradGeo} material={gradMat} />
      {/* Gradientes este y norte (ítem 3 de aquarium-collision-naturalness.md):
          sin ellos, mirar "al frente" desde el extremo final del túnel en
          Explorar atravesaba el vidrio con background puro (#01050b) — el
          vacío negro del diagnóstico. Mismo geo/material ya cacheados (+2 quads
          de material basic, costo despreciable). */}
      <mesh position={[AQUARIUM_BOUNDS.x + 4, 0.5, 0]} rotation={[0, -Math.PI / 2, 0]} geometry={gradGeo} material={gradMat} />
      <mesh position={[0, 0.5, AQUARIUM_BOUNDS.z + 4]} rotation={[0, Math.PI, 0]} geometry={gradGeo} material={gradMat} />

      {rocks.map((r, i) => (
        <mesh
          key={i}
          position={[r.x, r.y, r.z]}
          rotation={[0.15, r.rot, 0]}
          scale={[r.s, r.s * 0.7, r.s * 0.5]}
          material={rockMats[r.layer]}
        >
          <dodecahedronGeometry args={[0.5, 0]} />
        </mesh>
      ))}
    </group>
  )
}
