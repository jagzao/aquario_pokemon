import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useMemo, useState } from 'react'
import { useGLTF, useAnimations } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useTrail } from '../../hooks/useTrail'
import { SkeletonUtils } from 'three-stdlib'
import type { PokemonData } from '../../types/pokemon'
import { useRandomSwimming } from '../../hooks/useRandomSwimming'
import { useBoneSway } from '../../hooks/useBoneSway'
import { ErrorBoundary } from '../common/ErrorBoundary'
import { normalizeGltfModel } from '../../utils/normalizeGltfModel'
import { POKEMON_MODEL_DEFAULTS } from '../../utils/modelConfig'

type Props = {
  pokemon: PokemonData
  selected: boolean
  reducedMotion: boolean
  isMobile: boolean
  onSelect: (id: string) => void
  onRegister: (id: string, ref: React.RefObject<THREE.Group | null>) => void
  onBroken: (id: string) => void
  allRefs: React.RefObject<Map<string, React.RefObject<THREE.Group | null>>>
}

// Umbral de targetSize bajo el cual un cuerpo aporta tan poco a un shadow map de
// 1024px que cubre todo el tanque que no vale el costo de que emita sombra propia.
const SHADOW_MIN_TARGET_SIZE = 0.1

export function PokemonModel({ pokemon, selected, reducedMotion, isMobile, onSelect, onRegister, onBroken, allRefs }: Props) {
  // Sombras: desactivadas en móvil para todos (ya usa material de vidrio más barato
  // y DPR más bajo); en desktop, además, desactivadas para los cuerpos chicos/fallback
  // cuya sombra real casi no se lee contra un shadow map que cubre todo el tanque.
  const castShadow = !isMobile && pokemon.model.targetSize >= SHADOW_MIN_TARGET_SIZE
  const groupRef = useRef<THREE.Group>(null)
  const [hovered, setHovered] = useState(false)
  const defaults = POKEMON_MODEL_DEFAULTS[pokemon.id]
  // Memoizado: si se recrea en cada render, dispara de nuevo la normalización del
  // GLB (ver NormalizedPokemonModel) cada vez que cambia hover/selección.
  const config = useMemo(() => ({ ...defaults, ...pokemon.model }), [defaults, pokemon])

  useRandomSwimming(groupRef, pokemon, selected, reducedMotion, allRefs)
  useTrail(groupRef, pokemon.id)

  useEffect(() => {
    onRegister(pokemon.id, groupRef)
    return () => onRegister(pokemon.id, { current: null })
  }, [onRegister, pokemon.id])

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : 'auto'
    return () => {
      document.body.style.cursor = 'auto'
    }
  }, [hovered])

  const handleError = useCallback(() => {
    if (import.meta.env.DEV) {
      console.warn(`[modelo roto] ${pokemon.name} (${pokemon.model.path})`)
    }
    onBroken(pokemon.id)
  }, [pokemon, onBroken])

  const handlePointerDown = useCallback(
    (e: { stopPropagation: () => void }) => {
      e.stopPropagation()
      onSelect(pokemon.id)
    },
    [onSelect, pokemon.id],
  )

  const handlePointerEnter = useCallback(
    (e: { stopPropagation: () => void }) => {
      e.stopPropagation()
      setHovered(true)
    },
    [],
  )

  const handlePointerLeave = useCallback(() => {
    setHovered(false)
  }, [])

  return (
    <group
      ref={groupRef}
      name={pokemon.id}
      position={pokemon.model.initialPosition}
      onPointerDown={handlePointerDown}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
    >
      {(hovered || selected) && (
        <pointLight
          color="#67e8f9"
          intensity={selected ? 2.0 : 1.0}
          distance={3.5}
          position={[0, 0.6, 0.4]}
        />
      )}
      {/* Protagonista: rim back para separar silueta del fondo cuando está seleccionado. */}
      {selected && (
        <pointLight
          color="#bfe8ff"
          intensity={1.4}
          distance={3}
          position={[0, 0.6, -1.2]}
        />
      )}
      {/* Eco 3D de los corner brackets del panel de detalle 2D (.sheet-inner::before/
          ::after en aquarium.css) — mismo color que el rim light de arriba. */}
      {selected && <SelectionBrackets size={Math.max(config.targetSize, 0.5)} />}

      <ErrorBoundary label={pokemon.name} fallback={null} onError={handleError}>
        <Suspense fallback={null}>
          <NormalizedPokemonModel pokemon={pokemon} config={config} selected={selected} castShadow={castShadow} />
        </Suspense>
      </ErrorBoundary>
    </group>
  )
}

/**
 * Marco de 4 esquinas en forma de L, billboard hacia cámara — eco del panel de
 * detalle 2D. Geometría estática (memoizada), solo la orientación del grupo se
 * actualiza cada frame para encarar la cámara (mismo patrón ya usado en
 * TunnelHotspots.tsx y AquariumTunnel.tsx's GlassRipple).
 */
function SelectionBrackets({ size }: { size: number }) {
  const groupRef = useRef<THREE.Group>(null)
  useFrame((state) => {
    groupRef.current?.quaternion.copy(state.camera.quaternion)
  })

  const half = size * 0.9
  const armLen = size * 0.35
  const thickness = Math.max(size * 0.045, 0.01)
  const corners: [number, number][] = [
    [-half, half],
    [half, half],
    [-half, -half],
    [half, -half],
  ]

  return (
    <group ref={groupRef} position={[0, size * 0.15, 0]}>
      {corners.map(([x, y]) => (
        <group key={`${x}-${y}`} position={[x, y, 0]}>
          <mesh position={[(-Math.sign(x) * armLen) / 2, 0, 0]}>
            <boxGeometry args={[armLen, thickness, thickness]} />
            <meshBasicMaterial color="#bfe8ff" toneMapped={false} />
          </mesh>
          <mesh position={[0, (-Math.sign(y) * armLen) / 2, 0]}>
            <boxGeometry args={[thickness, armLen, thickness]} />
            <meshBasicMaterial color="#bfe8ff" toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function NormalizedPokemonModel({
  pokemon,
  config,
  selected,
  castShadow,
}: {
  pokemon: PokemonData
  config: PokemonData['model']
  selected: boolean
  castShadow: boolean
}) {
  const { scene, animations } = useGLTF(pokemon.model.path)
  const groupRef = useRef<THREE.Group>(null)
  const skinnedMeshRef = useRef<THREE.SkinnedMesh | null>(null)
  const { actions, names } = useAnimations(animations, groupRef)

  useBoneSway(skinnedMeshRef, pokemon.boneSway, pokemon.movement.speed, selected)

  useEffect(() => {
    if (names.length > 0) {
      const action = actions[names[0]]
      action?.reset().fadeIn(0.3).play()
      return () => {
        action?.fadeOut(0.3)
      }
    }
  }, [actions, names])

  // Clonar y normalizar en el mismo paso: normalizeGltfModel mide y transforma el
  // objeto in-place, así que debe correr exactamente una vez sobre un clon recién
  // creado a partir de `scene` (el original cacheado, nunca transformado). Si se
  // separa en un useEffect aparte, cualquier re-render (incl. el doble-invoke de
  // StrictMode) vuelve a medir un objeto ya transformado y compone la escala/rotación.
  const cloned = useMemo(() => {
    const c = SkeletonUtils.clone(scene)
    c.traverse((child) => {
      const m = child as THREE.Mesh
      if (m.isMesh) {
        m.castShadow = castShadow
        m.receiveShadow = false
      }
    })
    normalizeGltfModel(c, {
      targetSize: config.targetSize,
      sizeAxis: config.sizeAxis,
      rotationOffset: config.rotationOffset,
      centerOffset: config.centerOffset,
      scaleMultiplier: config.scaleMultiplier,
    })
    return c
  }, [scene, config, castShadow])

  useLayoutEffect(() => {
    let found: THREE.SkinnedMesh | null = null
    cloned.traverse((child) => {
      if (!found && (child as THREE.SkinnedMesh).isSkinnedMesh) found = child as THREE.SkinnedMesh
    })
    skinnedMeshRef.current = found
  }, [cloned])

  return (
    <group ref={groupRef}>
      <primitive object={cloned} />
    </group>
  )
}
