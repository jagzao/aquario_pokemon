import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { POKEMON_LIST } from '../../data/pokemon'
import type { Quality } from '../../hooks/useResponsiveQuality'
import type { PokemonAvailability } from '../../types/pokemon'
import { AquariumScene } from './AquariumScene'
import { LoadingExperience } from './LoadingExperience'

POKEMON_LIST.forEach((p) => useGLTF.preload(p.model.path))

type Props = {
  quality: Quality
  selectedId: string | null
  onSelect: (id: string) => void
  onDeselect: () => void
  availability: Record<string, PokemonAvailability>
  onModelBroken: (id: string) => void
}

export function AquariumCanvas({ quality, selectedId, onSelect, onDeselect, availability, onModelBroken }: Props) {
  return (
    <Canvas
      frameloop="always"
      dpr={quality.dpr}
      gl={{
        antialias: quality.antialias,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.15,
        outputColorSpace: THREE.SRGBColorSpace,
      }}
      shadows={false}
      camera={{ position: [0, 1.2, 12], fov: 55, near: 0.1, far: 60 }}
      onPointerMissed={onDeselect}
      onCreated={(state) => {
        // Expone la escena para inspección en tests e2e (Playwright); sin costo en runtime.
        const w = window as unknown as {
          __aquariumScene?: THREE.Scene
          __getPokemonWorldBox?: (id: string) => { min: number[]; max: number[] } | null
          __getBoneRotation?: (id: string, boneName: string) => number | null
          __clickPokemon?: (id: string) => boolean
        }
        w.__aquariumScene = state.scene
        w.__getPokemonWorldBox = (id) => {
          const obj = state.scene.getObjectByName(id)
          if (!obj) return null
          const box = new THREE.Box3().setFromObject(obj)
          return { min: box.min.toArray(), max: box.max.toArray() }
        }
        // Simula un click real (usado por tests e2e): encuentra un pixel de
        // pantalla que resuelve sobre `id` vía raycast y despacha el evento de
        // puntero sobre ese pixel en el mismo tick — nada de round-trip
        // Node↔navegador entre "verificar" y "clickear", que es lo que dejaba a
        // otra criatura grande (ej. Gyarados) colarse en el pixel objetivo
        // mientras nadaba por delante.
        w.__clickPokemon = (id) => {
          const obj = state.scene.getObjectByName(id)
          if (!obj) return false
          const box = new THREE.Box3().setFromObject(obj)
          const { width, height } = state.size
          const raycaster = new THREE.Raycaster()

          // El centro geométrico del AABB no siempre cae sobre la malla (formas
          // no convexas, ej. un pato con el cuello/cola fuera del cuerpo pueden
          // dejarlo en espacio vacío). Se prueba una grilla de puntos dentro del
          // rectángulo 2D proyectado, del centro hacia afuera.
          const corners: THREE.Vector3[] = []
          for (const x of [box.min.x, box.max.x]) {
            for (const y of [box.min.y, box.max.y]) {
              for (const z of [box.min.z, box.max.z]) {
                corners.push(new THREE.Vector3(x, y, z).project(state.camera))
              }
            }
          }
          const minX = Math.min(...corners.map((c) => c.x))
          const maxX = Math.max(...corners.map((c) => c.x))
          const minY = Math.min(...corners.map((c) => c.y))
          const maxY = Math.max(...corners.map((c) => c.y))

          const resolvesToId = (ndcX: number, ndcY: number) => {
            raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), state.camera)
            const hits = raycaster.intersectObjects(state.scene.children, true)
            if (hits.length === 0) return false
            let node: THREE.Object3D | null = hits[0].object
            while (node && node.name !== id) node = node.parent
            return node !== null
          }

          // Grilla más fina que antes: con Pokémon muy chicos (targetSize
          // reducido a propósito) el AABB proyectado es minúsculo y una
          // grilla rala tiene baja probabilidad de caer sobre la malla real
          // en cualquier frame dado.
          const steps = [0, 0.15, -0.15, 0.3, -0.3, 0.45, -0.45]
          for (const fy of steps) {
            for (const fx of steps) {
              const ndcX = (minX + maxX) / 2 + fx * (maxX - minX)
              const ndcY = (minY + maxY) / 2 + fy * (maxY - minY)
              if (!resolvesToId(ndcX, ndcY)) continue
              const canvas = state.gl.domElement
              const rect = canvas.getBoundingClientRect()
              const clientX = rect.left + ((ndcX + 1) / 2) * width
              const clientY = rect.top + ((1 - ndcY) / 2) * height
              const opts = { clientX, clientY, bubbles: true, cancelable: true, button: 0, pointerId: 1 }
              canvas.dispatchEvent(new PointerEvent('pointerdown', opts))
              canvas.dispatchEvent(new PointerEvent('pointerup', opts))
              return true
            }
          }
          return false
        }
        w.__getBoneRotation = (id, boneName) => {
          const obj = state.scene.getObjectByName(id)
          if (!obj) return null
          let found: THREE.Bone | null = null
          obj.traverse((child) => {
            if (found) return
            const skinned = child as THREE.SkinnedMesh
            if (skinned.isSkinnedMesh) {
              const bone = skinned.skeleton.bones.find((b) => b.name === boneName)
              if (bone) found = bone
            }
          })
          return found ? (found as THREE.Bone).rotation.y : null
        }
      }}
    >
      <Suspense fallback={<LoadingExperience />}>
        <AquariumScene
          quality={quality}
          selectedId={selectedId}
          onSelect={onSelect}
          availability={availability}
          onModelBroken={onModelBroken}
        />
      </Suspense>
    </Canvas>
  )
}
