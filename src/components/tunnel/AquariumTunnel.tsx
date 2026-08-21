import { useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import {
  TUNNEL_CURVE,
  TUNNEL_HALF_WIDTH,
  TUNNEL_WALL_HEIGHT,
  TUNNEL_ARCH_RADIUS,
} from '../../behaviors/tunnelPath'

type Props = {
  isMobile: boolean
  reducedMotion: boolean
  ripple: { point: [number, number, number]; key: number } | null
  onGlassTouch: (point: [number, number, number]) => void
}

const SWEEP_STEPS = 140
const up = new THREE.Vector3(0, 1, 0)

/** Perfil del arco (pared derecha → techo curvo → pared izquierda), en coordenadas locales (lateral, altura). */
function archProfile(): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [new THREE.Vector2(TUNNEL_HALF_WIDTH, 0)]
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI
    pts.push(new THREE.Vector2(Math.cos(a) * TUNNEL_HALF_WIDTH, TUNNEL_WALL_HEIGHT + Math.sin(a) * TUNNEL_ARCH_RADIUS))
  }
  pts.push(new THREE.Vector2(-TUNNEL_HALF_WIDTH, 0))
  return pts
}

/** Barre un perfil 2D a lo largo de la curva del túnel con marcos estables (up fijo). */
function sweepGeometry(profile: THREE.Vector2[], steps = SWEEP_STEPS): THREE.BufferGeometry {
  const rings = steps + 1
  const cols = profile.length
  const positions = new Float32Array(rings * cols * 3)
  const uvs = new Float32Array(rings * cols * 2)
  const indices: number[] = []
  const p = new THREE.Vector3()
  const tan = new THREE.Vector3()

  for (let s = 0; s < rings; s++) {
    const t = s / steps
    TUNNEL_CURVE.getPointAt(t, p)
    TUNNEL_CURVE.getTangentAt(t, tan)
    tan.y = 0
    tan.normalize()
    const rx = tan.z
    const rz = -tan.x
    for (let j = 0; j < cols; j++) {
      const { x: lx, y: ly } = profile[j]
      const idx = (s * cols + j) * 3
      positions[idx] = p.x + rx * lx
      positions[idx + 1] = p.y + ly
      positions[idx + 2] = p.z + rz * lx
      uvs[(s * cols + j) * 2] = t * 12
      uvs[(s * cols + j) * 2 + 1] = j / (cols - 1)
    }
  }
  for (let s = 0; s < steps; s++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = s * cols + j
      const b = a + cols
      indices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// Geometrías compartidas a nivel de módulo (una sola vez por sesión).
let cached: {
  glass: THREE.BufferGeometry
  floor: THREE.BufferGeometry
  glowLeft: THREE.BufferGeometry
  glowRight: THREE.BufferGeometry
  rib: THREE.TubeGeometry
} | null = null

function getGeometries() {
  if (cached) return cached
  const w = TUNNEL_HALF_WIDTH
  const ribCurve = new THREE.CatmullRomCurve3(
    archProfile().map(({ x, y }) => new THREE.Vector3(x, y, 0)),
    false,
    'catmullrom',
    0.1,
  )
  cached = {
    glass: sweepGeometry(archProfile()),
    floor: sweepGeometry([new THREE.Vector2(-w + 0.06, 0.02), new THREE.Vector2(w - 0.06, 0.02)]),
    glowLeft: sweepGeometry([new THREE.Vector2(-w + 0.05, 0.035), new THREE.Vector2(-w + 0.14, 0.035)], 80),
    glowRight: sweepGeometry([new THREE.Vector2(w - 0.14, 0.035), new THREE.Vector2(w - 0.05, 0.035)], 80),
    rib: new THREE.TubeGeometry(ribCurve, 40, 0.045, 6, false),
  }
  return cached
}

/** Textura procedural de banda de escaneo: una franja brillante que se repite a lo
 * largo del UV.x del túnel (uv.x = t*12, ver sweepGeometry) — con RepeatWrapping,
 * una sola franja en el canvas produce 12 anillos distribuidos por el túnel; animar
 * texture.offset.x los hace viajar. Mismo concepto que el scanline CSS 2D
 * (.app::before en globals.css), sin GLSL: el layout UV ya existente alcanza. */
function makeScanTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 16
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createLinearGradient(0, 0, 128, 0)
  grad.addColorStop(0, 'rgba(34,211,238,0)')
  grad.addColorStop(0.45, 'rgba(34,211,238,0)')
  grad.addColorStop(0.5, 'rgba(190,246,255,0.95)')
  grad.addColorStop(0.55, 'rgba(34,211,238,0)')
  grad.addColorStop(1, 'rgba(34,211,238,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 16)
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** Textura procedural de grid del piso: líneas finas cian, mismo patrón que el
 * repeating-linear-gradient del fondo 2D (globals.css). */
function makeGridTexture(): THREE.CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.strokeStyle = 'rgba(34,211,238,0.85)'
  ctx.lineWidth = 3
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3)
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(24, 2)
  return tex
}

// Singletons a nivel de módulo (mismo patrón que `cached`/getGeometries arriba):
// scanTexture se muta cada frame (offset.x) para animar la banda. React Compiler
// prohíbe mutar cualquier valor usado dentro de un useMemo (incluso si el valor en
// sí no vino de un hook) — así que tanto la textura como el material que la
// referencia quedan fuera de useMemo, como singletons de módulo.
let scanTextureSingleton: THREE.CanvasTexture | null = null
function getScanTexture(): THREE.CanvasTexture {
  if (!scanTextureSingleton) scanTextureSingleton = makeScanTexture()
  return scanTextureSingleton
}

let scanMaterialSingleton: THREE.MeshBasicMaterial | null = null
function getScanMaterial(): THREE.MeshBasicMaterial {
  if (!scanMaterialSingleton) {
    scanMaterialSingleton = new THREE.MeshBasicMaterial({
      map: getScanTexture(),
      color: '#22d3ee',
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    })
  }
  return scanMaterialSingleton
}

const RIB_COUNT = 9
const SCAN_SPEED = 0.08

function ribTransforms() {
  const transforms: { position: THREE.Vector3; quaternion: THREE.Quaternion }[] = []
  const tan = new THREE.Vector3()
  const m = new THREE.Matrix4()
  for (let i = 0; i < RIB_COUNT; i++) {
    const t = 0.06 + (i / (RIB_COUNT - 1)) * 0.88
    const position = TUNNEL_CURVE.getPointAt(t, new THREE.Vector3())
    TUNNEL_CURVE.getTangentAt(t, tan)
    tan.y = 0
    tan.normalize()
    const right = new THREE.Vector3(tan.z, 0, -tan.x)
    m.makeBasis(right, up, tan)
    transforms.push({ position, quaternion: new THREE.Quaternion().setFromRotationMatrix(m) })
  }
  return transforms
}

export function AquariumTunnel({ isMobile, reducedMotion, ripple, onGlassTouch }: Props) {
  const geos = useMemo(() => getGeometries(), [])
  const ribs = useMemo(() => ribTransforms(), [])
  const gridTexture = useMemo(() => makeGridTexture(), [])

  const glassMaterial = useMemo(() => {
    if (isMobile) {
      return new THREE.MeshStandardMaterial({
        color: '#a8e8f5',
        transparent: true,
        opacity: 0.14,
        roughness: 0.15,
        metalness: 0.05,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    }
    return new THREE.MeshPhysicalMaterial({
      color: '#bdf4ff',
      transmission: 0.6,
      thickness: 0.08,
      roughness: 0.06,
      metalness: 0.02,
      clearcoat: 0.5,
      clearcoatRoughness: 0.2,
      envMapIntensity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  }, [isMobile])

  // Fresnel falso: malla duplicada, ligeramente sobre-escalada, cara trasera con
  // blending aditivo — el truco clásico de rim glow sin shader custom.
  const rimMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.12,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  )

  const scanMaterial = isMobile ? null : getScanMaterial()

  useFrame((_, delta) => {
    if (reducedMotion || isMobile) return
    // Llamada directa al getter (no una variable local capturada del render): el
    // linter de React Compiler prohíbe mutar cualquier binding local desde un
    // closure que escapa el render (useFrame corre fuera del ciclo de render).
    getScanTexture().offset.x -= delta * SCAN_SPEED
  })

  const handleGlassClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 8) return // fue un drag para mirar, no un toque
    e.stopPropagation()
    onGlassTouch([e.point.x, e.point.y, e.point.z])
  }

  return (
    <group>
      <mesh name="tunnel-glass" geometry={geos.glass} material={glassMaterial} onClick={handleGlassClick} renderOrder={10} />
      {!isMobile && (
        <>
          <mesh name="tunnel-rim-glow" geometry={geos.glass} material={rimMaterial} scale={[1.012, 1.012, 1.012]} renderOrder={11} />
          {scanMaterial && <mesh name="tunnel-scan-band" geometry={geos.glass} material={scanMaterial} renderOrder={12} />}
        </>
      )}

      <mesh name="tunnel-floor-grid" geometry={geos.floor}>
        <meshStandardMaterial
          color="#0b2438"
          roughness={0.85}
          metalness={0.1}
          emissive="#22d3ee"
          emissiveMap={gridTexture}
          emissiveIntensity={isMobile ? 0.25 : 0.4}
        />
      </mesh>

      <mesh name="tunnel-glow-left" geometry={geos.glowLeft}>
        <meshBasicMaterial color="#22d3ee" toneMapped={false} transparent opacity={0.5} />
      </mesh>
      <mesh name="tunnel-glow-right" geometry={geos.glowRight}>
        <meshBasicMaterial color="#22d3ee" toneMapped={false} transparent opacity={0.5} />
      </mesh>

      {ribs.map((r, i) => (
        <mesh key={i} geometry={geos.rib} position={r.position} quaternion={r.quaternion}>
          <meshStandardMaterial color="#2b4f66" roughness={0.4} metalness={0.65} />
        </mesh>
      ))}

      {ripple && <GlassRipple key={ripple.key} point={ripple.point} reducedMotion={reducedMotion} />}
    </group>
  )
}

const RIPPLE_BUBBLES = 6

function GlassRipple({ point, reducedMotion }: { point: [number, number, number]; reducedMotion: boolean }) {
  const ringRef = useRef<THREE.Mesh>(null)
  const bubblesRef = useRef<THREE.Group>(null)
  const start = useRef<number | null>(null)
  const { camera } = useThree()

  const offsets = useMemo(
    () =>
      Array.from({ length: RIPPLE_BUBBLES }, (_, i) => ({
        x: Math.sin(i * 2.4) * 0.12,
        z: Math.cos(i * 1.7) * 0.12,
        speed: 0.35 + (i % 3) * 0.12,
      })),
    [],
  )

  useFrame((state) => {
    if (start.current === null) start.current = state.clock.elapsedTime
    const t = state.clock.elapsedTime - start.current
    const life = Math.min(1, t / 1.4)
    const ring = ringRef.current
    if (ring) {
      const scale = 0.15 + life * (reducedMotion ? 0.4 : 1.1)
      ring.scale.setScalar(scale)
      ring.quaternion.copy(camera.quaternion)
      const mat = ring.material as THREE.MeshBasicMaterial
      mat.opacity = 0.7 * (1 - life)
    }
    const bubbles = bubblesRef.current
    if (bubbles) {
      bubbles.children.forEach((b, i) => {
        b.position.y = t * offsets[i].speed
        b.position.x = offsets[i].x + Math.sin(t * 3 + i) * 0.03
      })
      bubbles.visible = life < 1
    }
  })

  return (
    <group position={point}>
      <mesh ref={ringRef} renderOrder={11}>
        <ringGeometry args={[0.09, 0.13, 28]} />
        <meshBasicMaterial color="#bfefff" transparent opacity={0.7} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <group ref={bubblesRef}>
        {offsets.map((o, i) => (
          <mesh key={i} position={[o.x, 0, o.z]}>
            <sphereGeometry args={[0.02, 6, 6]} />
            <meshBasicMaterial color="#dff6ff" transparent opacity={0.55} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
