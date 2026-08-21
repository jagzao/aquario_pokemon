import { Suspense } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { POKEMON_LIST } from '../../data/pokemon'
import type { Quality } from '../../hooks/useResponsiveQuality'
import type { PokemonAvailability } from '../../types/pokemon'
import type { TunnelMode } from '../../behaviors/worldState'
import { worldState } from '../../behaviors/worldState'
import { distanceToTunnel } from '../../behaviors/tunnelPath'
import { AquariumScene } from './AquariumScene'
import { LoadingExperience } from './LoadingExperience'

const FRAME_STATS_WINDOW_MS = 3000

const stats = {
  frameCount: 0,
  lastTime: performance.now(),
  fps: 0,
  drawCalls: 0,
}

function FrameStatsCollector() {
  useFrame((state) => {
    stats.frameCount++
    stats.drawCalls = state.gl.info.render.calls
    const now = performance.now()
    if (now - stats.lastTime >= FRAME_STATS_WINDOW_MS) {
      stats.fps = (stats.frameCount / (now - stats.lastTime)) * 1000
      stats.frameCount = 0
      stats.lastTime = now
    }
  })
  return null
}

POKEMON_LIST.forEach((p) => useGLTF.preload(p.model.path))

type Props = {
  quality: Quality
  selectedId: string | null
  onSelect: (id: string) => void
  onDeselect: () => void
  availability: Record<string, PokemonAvailability>
  onModelBroken: (id: string) => void
  mode: TunnelMode
  paused: boolean
  tourRestartKey: number
  followId: string | null
  onTourEnd: () => void
  onOpenHotspot: (id: string) => void
  onGlassTouch: (point: [number, number, number]) => void
  feed: { point: [number, number, number]; key: number } | null
  ripple: { point: [number, number, number]; key: number } | null
}

export function AquariumCanvas({
  quality,
  selectedId,
  onSelect,
  onDeselect,
  availability,
  onModelBroken,
  mode,
  paused,
  tourRestartKey,
  followId,
  onTourEnd,
  onOpenHotspot,
  onGlassTouch,
  feed,
  ripple,
}: Props) {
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
      shadows="soft"
      camera={{ position: [-6, -0.4, 0.8], fov: 65, near: 0.1, far: 60 }}
      onPointerMissed={onDeselect}
      onCreated={(state) => {
        // Expone la escena para inspección en tests e2e (Playwright); sin costo en runtime.
        const w = window as unknown as {
          __aquariumScene?: THREE.Scene
          __getPokemonWorldBox?: (id: string) => { min: number[]; max: number[] } | null
          __getDecorWorldBox?: (id: string) => { min: number[]; max: number[] } | null
          __getBoneRotation?: (id: string, boneName: string) => number | null
          __clickPokemon?: (id: string) => boolean
          __getCameraT?: () => number
          __distanceToTunnelAxis?: (x: number, y: number, z: number) => number
          __getFrameStats?: () => { fps: number; frameCount: number; drawCalls: number }
          __resetFrameStats?: () => void
        }
        w.__aquariumScene = state.scene
        // Hooks de test (Playwright), sin costo en runtime de producción — mismo
        // criterio que los de abajo.
        w.__getCameraT = () => worldState.cameraT
        w.__distanceToTunnelAxis = (x, y, z) => distanceToTunnel(new THREE.Vector3(x, y, z))
        w.__getPokemonWorldBox = (id) => {
          const obj = state.scene.getObjectByName(id)
          if (!obj) return null
          const box = new THREE.Box3().setFromObject(obj)
          return { min: box.min.toArray(), max: box.max.toArray() }
        }
        // Caja mundial de un asset de decoración por id (EnvironmentAssetModel
        // nombra su grupo con asset.id). Para tests e2e de clearance, mismo
        // patrón que __getPokemonWorldBox.
        w.__getDecorWorldBox = (id) => {
          const obj = state.scene.getObjectByName(id)
          if (!obj) return null
          const box = new THREE.Box3().setFromObject(obj)
          if (box.isEmpty()) return null
          return { min: box.min.toArray(), max: box.max.toArray() }
        }
        w.__clickPokemon = (id) => {
          const obj = state.scene.getObjectByName(id)
          if (!obj) return false
          const box = new THREE.Box3().setFromObject(obj)
          const { width, height } = state.size
          const raycaster = new THREE.Raycaster()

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

        w.__getFrameStats = () => ({ fps: Math.round(stats.fps), frameCount: stats.frameCount, drawCalls: stats.drawCalls })
        w.__resetFrameStats = () => {
          stats.frameCount = 0
          stats.lastTime = performance.now()
          stats.fps = 0
          stats.drawCalls = 0
        }
      }}
    >
      <Suspense fallback={<LoadingExperience />}>
        <FrameStatsCollector />
        <AquariumScene
          quality={quality}
          selectedId={selectedId}
          onSelect={onSelect}
          availability={availability}
          onModelBroken={onModelBroken}
          mode={mode}
          paused={paused}
          tourRestartKey={tourRestartKey}
          followId={followId}
          onTourEnd={onTourEnd}
          onOpenHotspot={onOpenHotspot}
          onGlassTouch={onGlassTouch}
          feed={feed}
          ripple={ripple}
        />
      </Suspense>
    </Canvas>
  )
}
