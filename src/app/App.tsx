import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { POKEMON_LIST, ROSTER } from '../data/pokemon'
import type { TunnelMode } from '../behaviors/worldState'
import { worldState } from '../behaviors/worldState'
import { useResponsiveQuality } from '../hooks/useResponsiveQuality'
import { useWebGLSupport } from '../hooks/useWebGLSupport'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { usePokemonAvailability } from '../hooks/usePokemonAvailability'
import { AquariumCanvas } from '../components/aquarium/AquariumCanvas'
import { PokemonDetail } from '../components/pokemon/PokemonDetail'
import { FloatingHud } from '../components/layout/FloatingHud'
import { PokemonDock } from '../components/layout/PokemonDock'
import { MobileBottomSheet } from '../components/layout/MobileBottomSheet'
import { CreditsDialog } from '../components/layout/CreditsDialog'
import { TourControls } from '../components/layout/TourControls'
import { HotspotCard } from '../components/layout/HotspotCard'
import { VirtualJoystick } from '../components/layout/VirtualJoystick'
import { HOTSPOTS } from '../components/tunnel/TunnelHotspots'
import { RotateCcw } from 'lucide-react'
import { ErrorBoundary } from '../components/common/ErrorBoundary'
import { UnsupportedWebGL } from '../components/common/UnsupportedWebGL'

function TourEndLogo() {
  const [imageFailed, setImageFailed] = useState(false)

  if (imageFailed) {
    return (
      <div className="tour-end-logo" aria-label="Zo systems">
        <span className="tour-end-zo">Zo</span>
        <span className="tour-end-systems">systems</span>
      </div>
    )
  }

  return (
    <img
      className="tour-end-logo-img"
      src="/logo.png"
      alt="Zo systems"
      onError={() => setImageFailed(true)}
    />
  )
}

export default function App() {
  const webgl = useWebGLSupport()
  const quality = useResponsiveQuality()
  const install = useInstallPrompt()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [creditsOpen, setCreditsOpen] = useState(false)
  const [interacted, setInteracted] = useState(false)
  const [needRefresh, setNeedRefresh] = useState<(() => void) | null>(null)
  const [mode, setMode] = useState<TunnelMode>('tour')
  const [paused, setPaused] = useState(false)
  const [tourEnded, setTourEnded] = useState(false)
  const [tourRestartKey, setTourRestartKey] = useState(0)
  const [followId, setFollowId] = useState<string | null>(null)
  const [activeHotspot, setActiveHotspot] = useState<string | null>(null)
  const [ripple, setRipple] = useState<{ point: [number, number, number]; key: number } | null>(null)
  const [feed, setFeed] = useState<{ point: [number, number, number]; key: number } | null>(null)
  const { status: availability, markBroken } = usePokemonAvailability(POKEMON_LIST)
  const liveRoster = useMemo(
    () => ROSTER.map((r) => ({ name: r.name, available: availability[r.name.toLowerCase()] === 'ready' })),
    [availability],
  )
  const availableCount = liveRoster.filter((r) => r.available).length
  const feedKey = useRef(0)

  const onSelect = useCallback((id: string) => {
    setSelectedId(id)
    setInteracted(true)
    setPaused(true)
  }, [])

  const onDockSelect = useCallback((id: string) => {
    setSelectedId(id)
    setInteracted(true)
    setFollowId(id)
    setMode('follow')
    setPaused(false)
  }, [])

  const onDeselect = useCallback(() => {
    setSelectedId(null)
    setPaused(false)
    setMode((m) => {
      if (m === 'follow') {
        setFollowId(null)
        return 'tour'
      }
      return m
    })
  }, [])

  const onTourEnd = useCallback(() => {
    setTourEnded(true)
    setPaused(true)
  }, [])

  const onTogglePause = useCallback(() => {
    if (tourEnded) {
      setTourEnded(false)
      setPaused(false)
      setTourRestartKey((k) => k + 1)
    } else {
      setPaused((p) => !p)
    }
  }, [tourEnded])

  const onRestart = useCallback(() => {
    setTourEnded(false)
    setPaused(false)
    setTourRestartKey((k) => k + 1)
  }, [])

  const onSetMode = useCallback((next: 'tour' | 'explore') => {
    setMode(next)
    setTourEnded(false)
    setPaused(false)
    setFollowId(null)
  }, [])

  const onFollow = useCallback((id: string) => {
    setFollowId(id)
    setMode('follow')
    setPaused(false)
    setSelectedId(null)
  }, [])

  const onBackToTunnel = useCallback(() => {
    setMode('tour')
    setFollowId(null)
    setPaused(false)
  }, [])

  const onFeed = useCallback(() => {
    feedKey.current += 1
    setFeed({ point: [worldState.cameraPos.x, worldState.cameraPos.y + 0.8, worldState.cameraPos.z], key: feedKey.current })
  }, [])

  const onGlassTouch = useCallback((point: [number, number, number]) => {
    setRipple({ point, key: performance.now() })
  }, [])

  const onOpenHotspot = useCallback((id: string) => {
    setActiveHotspot(id)
    setPaused(true)
  }, [])

  const onCloseHotspot = useCallback(() => {
    setActiveHotspot(null)
    setPaused(false)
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
        if (activeHotspot) {
          onCloseHotspot()
        } else {
          onDeselect()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDeselect, activeHotspot, onCloseHotspot])

  if (!webgl) return <UnsupportedWebGL />

  const selected = POKEMON_LIST.find((p) => p.id === selectedId) ?? null
  const hotspot = activeHotspot ? HOTSPOTS.find((h) => h.id === activeHotspot) ?? null : null

  return (
    <div className="app">
      <FloatingHud
        onOpenCredits={() => setCreditsOpen(true)}
        installAvailable={install.available}
        onInstall={install.install}
        roster={liveRoster}
        availableCount={availableCount}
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
            availability={availability}
            onModelBroken={markBroken}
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
        </ErrorBoundary>

        {!interacted && <p className="hint">Arrastra para mirar alrededor mientras recorres el túnel</p>}
      </main>

      {selected && (
        <MobileBottomSheet open onClose={onDeselect}>
          <PokemonDetail pokemon={selected} onClose={onDeselect} />
        </MobileBottomSheet>
      )}

      {hotspot && <HotspotCard hotspot={hotspot} onClose={onCloseHotspot} />}

      {tourEnded && (
        <div className="tour-end" role="status" aria-live="polite">
          <TourEndLogo />
          <p className="tour-end-text">Has llegado al final del recorrido</p>
          <button className="pill-button primary" onClick={onRestart} aria-label="Reiniciar recorrido">
            <RotateCcw size={16} />
            <span>Reiniciar</span>
          </button>
        </div>
      )}

      <TourControls
        mode={mode}
        paused={paused}
        tourEnded={tourEnded}
        feedReady
        onTogglePause={onTogglePause}
        onRestart={onRestart}
        onSetMode={onSetMode}
        onFeed={onFeed}
        onFollow={onFollow}
        onBackToTunnel={onBackToTunnel}
        onOpenHotspot={onOpenHotspot}
      />

      {mode === 'explore' && quality.isMobile && <VirtualJoystick />}

      <PokemonDock roster={liveRoster} selectedId={selectedId} onSelect={onDockSelect} />

      {creditsOpen && <CreditsDialog onClose={() => setCreditsOpen(false)} roster={liveRoster} />}

      {needRefresh && (
        <div className="update-toast" role="alert">
          <span>Hay una nueva versión disponible.</span>
          <button onClick={needRefresh}>Actualizar</button>
        </div>
      )}
    </div>
  )
}
