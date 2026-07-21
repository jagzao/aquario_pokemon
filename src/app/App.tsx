import { useCallback, useEffect, useMemo, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { POKEMON_LIST, ROSTER } from '../data/pokemon'
import { useResponsiveQuality } from '../hooks/useResponsiveQuality'
import { useWebGLSupport } from '../hooks/useWebGLSupport'
import { useAmbientAudio } from '../hooks/useAmbientAudio'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { usePokemonAvailability } from '../hooks/usePokemonAvailability'
import { AquariumCanvas } from '../components/aquarium/AquariumCanvas'
import { PokemonDetail } from '../components/pokemon/PokemonDetail'
import { FloatingHud } from '../components/layout/FloatingHud'
import { MobileBottomSheet } from '../components/layout/MobileBottomSheet'
import { CreditsDialog } from '../components/layout/CreditsDialog'
import { ErrorBoundary } from '../components/common/ErrorBoundary'
import { UnsupportedWebGL } from '../components/common/UnsupportedWebGL'

export default function App() {
  const webgl = useWebGLSupport()
  const quality = useResponsiveQuality()
  const audio = useAmbientAudio()
  const install = useInstallPrompt()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [creditsOpen, setCreditsOpen] = useState(false)
  const [interacted, setInteracted] = useState(false)
  const [needRefresh, setNeedRefresh] = useState<(() => void) | null>(null)
  const { status: availability, markBroken } = usePokemonAvailability(POKEMON_LIST)
  const liveRoster = useMemo(
    () => ROSTER.map((r) => ({ name: r.name, available: availability[r.name.toLowerCase()] === 'ready' })),
    [availability],
  )
  const availableCount = liveRoster.filter((r) => r.available).length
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
      if (e.key === 'Escape') onDeselect()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDeselect])

  if (!webgl) return <UnsupportedWebGL />

  const selected = POKEMON_LIST.find((p) => p.id === selectedId) ?? null

  return (
    <div className="app">
      <FloatingHud
        onOpenCredits={() => setCreditsOpen(true)}
        onToggleAudio={audio.toggle}
        audioEnabled={audio.enabled}
        installAvailable={install.available}
        onInstall={install.install}
        selectedId={selectedId}
        onSelect={onSelect}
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
          />
        </ErrorBoundary>

        {!interacted && <p className="hint">Toca una criatura para explorar</p>}
      </main>

      {selected && (
        <MobileBottomSheet open onClose={onDeselect}>
          <PokemonDetail pokemon={selected} onClose={onDeselect} />
        </MobileBottomSheet>
      )}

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
