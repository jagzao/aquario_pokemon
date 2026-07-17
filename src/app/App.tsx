import { useCallback, useEffect, useRef, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { POKEMON_LIST } from '../data/pokemon'
import { useResponsiveQuality } from '../hooks/useResponsiveQuality'
import { useWebGLSupport } from '../hooks/useWebGLSupport'
import { useAmbientAudio } from '../hooks/useAmbientAudio'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { AquariumCanvas } from '../components/aquarium/AquariumCanvas'
import { PokemonDetail } from '../components/pokemon/PokemonDetail'
import { FloatingHud } from '../components/layout/FloatingHud'
import { MobileBottomSheet } from '../components/layout/MobileBottomSheet'
import { CreditsDialog } from '../components/layout/CreditsDialog'
import { TourControls } from '../components/layout/TourControls'
import { VirtualJoystick } from '../components/layout/VirtualJoystick'
import { HotspotCard } from '../components/layout/HotspotCard'
import { HOTSPOTS } from '../components/tunnel/TunnelHotspots'
import { ErrorBoundary } from '../components/common/ErrorBoundary'
import { UnsupportedWebGL } from '../components/common/UnsupportedWebGL'
import { worldState, nowSeconds, type TunnelMode } from '../behaviors/worldState'
import { pointBesideTunnel, TUNNEL_CENTER_Y } from '../behaviors/tunnelPath'
import * as THREE from 'three'

const FEED_COOLDOWN_MS = 10_000

export default function App() {
  const webgl = useWebGLSupport()
  const quality = useResponsiveQuality()
  const audio = useAmbientAudio()
  const install = useInstallPrompt()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [creditsOpen, setCreditsOpen] = useState(false)
  const [interacted, setInteracted] = useState(false)
  const [needRefresh, setNeedRefresh] = useState<(() => void) | null>(null)

  const [mode, setMode] = useState<TunnelMode>('tour')
  const [paused, setPaused] = useState(false)
  const [tourEnded, setTourEnded] = useState(false)
  const [restartKey, setRestartKey] = useState(0)
  const [followId, setFollowId] = useState<string | null>(null)
  const [hotspotId, setHotspotId] = useState<string | null>(null)
  const [ripple, setRipple] = useState<{ point: [number, number, number]; key: number } | null>(null)
  const [feed, setFeed] = useState<{ point: [number, number, number]; key: number } | null>(null)
  const [feedReady, setFeedReady] = useState(true)
  const prevModeRef = useRef<TunnelMode>('tour')

  useEffect(() => {
    worldState.mode = mode
  }, [mode])

  const onSelect = useCallback((id: string) => {
    setSelectedId(id)
    setInteracted(true)
  }, [])

  const onDeselect = useCallback(() => {
    setSelectedId(null)
  }, [])

  useEffect(() => {
    const update = registerSW({
      onNeedRefresh() {
        setNeedRefresh(() => () => update(true))
      },
    })
  }, [])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setSelectedId(null)
        setHotspotId(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const markInteracted = () => setInteracted(true)
    window.addEventListener('pointerdown', markInteracted, { once: true })
    window.addEventListener('keydown', markInteracted, { once: true })
    return () => {
      window.removeEventListener('pointerdown', markInteracted)
      window.removeEventListener('keydown', markInteracted)
    }
  }, [])

  const handleSetMode = useCallback((next: 'tour' | 'explore') => {
    setMode(next)
    setPaused(false)
    setTourEnded(false)
    setFollowId(null)
  }, [])

  const handleRestart = useCallback(() => {
    setRestartKey((k) => k + 1)
    setTourEnded(false)
    setPaused(false)
    setFollowId(null)
    setMode('tour')
  }, [])

  const handleFollow = useCallback((id: string) => {
    prevModeRef.current = mode === 'follow' ? prevModeRef.current : mode
    setFollowId(id)
    setMode('follow')
  }, [mode])

  const handleBackToTunnel = useCallback(() => {
    setFollowId(null)
    setMode(prevModeRef.current === 'follow' ? 'tour' : prevModeRef.current)
  }, [])

  const handleGlassTouch = useCallback((point: [number, number, number]) => {
    worldState.glassTouch.point.set(...point)
    worldState.glassTouch.at = nowSeconds()
    setRipple({ point, key: Date.now() })
  }, [])

  const handleFeed = useCallback(() => {
    if (!feedReady) return
    const point = pointBesideTunnel(
      worldState.cameraT + 0.03,
      Math.random() > 0.5 ? 1 : -1,
      0.7,
      TUNNEL_CENTER_Y + 0.6,
      new THREE.Vector3(),
    )
    worldState.food.point.copy(point)
    worldState.food.at = nowSeconds()
    setFeed({ point: [point.x, point.y, point.z], key: Date.now() })
    setFeedReady(false)
    window.setTimeout(() => setFeedReady(true), FEED_COOLDOWN_MS)
  }, [feedReady])

  const handleTourEnd = useCallback(() => {
    setTourEnded(true)
  }, [])

  if (!webgl) return <UnsupportedWebGL />

  const selected = POKEMON_LIST.find((p) => p.id === selectedId) ?? null
  const hotspot = HOTSPOTS.find((h) => h.id === hotspotId) ?? null
  // El avance se pausa también con el panel de detalle o un punto de interés abiertos.
  const effectivePaused = paused || selected !== null || hotspot !== null || creditsOpen

  const hint =
    mode === 'tour'
      ? 'El recorrido avanza solo · arrastra para mirar alrededor'
      : quality.isMobile
        ? 'Usa el joystick para moverte · arrastra para mirar'
        : 'WASD o flechas para moverte · arrastra para mirar'

  return (
    <div className="app">
      <FloatingHud
        mode={mode}
        onOpenCredits={() => setCreditsOpen(true)}
        onToggleAudio={audio.toggle}
        audioEnabled={audio.enabled}
        installAvailable={install.available}
        onInstall={install.install}
        selectedId={selectedId}
        onSelect={onSelect}
      />

      <main className="canvas-wrap">
        <ErrorBoundary
          label="canvas"
          fallback={
            <div className="unsupported">
              <p>Ocurrió un error al mostrar el acuario. Recarga la página para intentarlo de nuevo.</p>
            </div>
          }
        >
          <AquariumCanvas
            quality={quality}
            selectedId={selectedId}
            onSelect={onSelect}
            onDeselect={onDeselect}
            mode={mode}
            paused={effectivePaused}
            followId={followId}
            restartKey={restartKey}
            ripple={ripple}
            feed={feed}
            onGlassTouch={handleGlassTouch}
            onOpenHotspot={setHotspotId}
            onTourEnd={handleTourEnd}
          />
        </ErrorBoundary>

        {!interacted && mode !== 'follow' && <p className="hint">{hint}</p>}

        {tourEnded && mode === 'tour' && (
          <div className="tour-end" role="status">
            <p>Fin del recorrido.</p>
            <button className="pill-button primary" onClick={handleRestart} aria-label="Reiniciar recorrido">
              Volver a empezar
            </button>
          </div>
        )}

        {ripple && <div data-testid="glass-ripple" aria-hidden="true" hidden />}
      </main>

      {quality.isMobile && mode === 'explore' && <VirtualJoystick />}

      <TourControls
        mode={mode}
        paused={paused}
        tourEnded={tourEnded}
        feedReady={feedReady}
        onTogglePause={() => setPaused((p) => !p)}
        onRestart={handleRestart}
        onSetMode={handleSetMode}
        onFeed={handleFeed}
        onFollow={handleFollow}
        onBackToTunnel={handleBackToTunnel}
        onOpenHotspot={setHotspotId}
      />

      {hotspot && <HotspotCard hotspot={hotspot} onClose={() => setHotspotId(null)} />}

      {selected && (
        <MobileBottomSheet open onClose={onDeselect}>
          <PokemonDetail pokemon={selected} onClose={onDeselect} />
        </MobileBottomSheet>
      )}

      {creditsOpen && <CreditsDialog onClose={() => setCreditsOpen(false)} />}

      {needRefresh && (
        <div className="update-toast" role="alert">
          <span>Hay una nueva versión disponible.</span>
          <button onClick={needRefresh}>Actualizar</button>
        </div>
      )}
    </div>
  )
}
