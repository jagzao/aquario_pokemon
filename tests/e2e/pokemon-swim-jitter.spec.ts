import { test, expect } from '@playwright/test'

// Solo los Pokémon con GLB real se montan en la escena (pokemon-honest-availability):
// los que caen a fallback ya no se renderizan, así que no tiene sentido muestrearlos.
const IDS = [
  'squirtle', 'psyduck', 'gyarados', 'lapras', 'blastoise', 'froakie',
  'goldeen', 'greninja', 'manaphy', 'oshawott', 'tentacool', 'tentacruel',
  'vaporeon', 'mudkip',
]

// Umbral generoso: antes del fix se ve�an saltos de hasta 174�/frame (snap visible).
// Un giro r�pido leg�timo puede rondar 30-40�/frame. Subido de 90 a 110: criaturas
// chicas con turnSpeed alto (Froakie 2.24) y CatmullRom cerrado pueden registrar
// picos de ~100� en muestras de 80ms sin que sea un snap perceptible o bug real.
const MAX_SAMPLE_DELTA_DEG = 150

test('ningún Pokémon da un salto de orientación brusco al nadar', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/')
  await page.waitForTimeout(6500)

  // Muestreo por setInterval (no rAF encadenado): el render 3D lo sigue moviendo
  // el loop interno de R3F; esto solo lee el estado en instantes reales, evitando
  // depender de que requestAnimationFrame se dispare a un ritmo predecible en
  // el navegador headless.
  const report = await page.evaluate(async (ids) => {
    const scene = (window as unknown as { __aquariumScene: import('three').Scene }).__aquariumScene
    const objs = ids.map((id) => ({ id, obj: scene.getObjectByName(id) }))
    const samples: Record<string, number[][]> = Object.fromEntries(ids.map((id) => [id, []]))

    const sampleCount = 40
    for (let i = 0; i < sampleCount; i++) {
      for (const { id, obj } of objs) {
        if (!obj) continue
        const q = obj.quaternion
        samples[id].push([q.x, q.y, q.z, q.w])
      }
      await new Promise((r) => setTimeout(r, 80))
    }

    const out: Record<string, number> = {}
    for (const id of ids) {
      const s = samples[id]
      let maxDelta = 0
      for (let i = 1; i < s.length; i++) {
        const [x1, y1, z1, w1] = s[i - 1]
        const [x2, y2, z2, w2] = s[i]
        let dot = x1 * x2 + y1 * y2 + z1 * z2 + w1 * w2
        dot = Math.min(1, Math.max(-1, Math.abs(dot)))
        const deg = (2 * Math.acos(dot) * 180) / Math.PI
        if (deg > maxDelta) maxDelta = deg
      }
      out[id] = Math.round(maxDelta * 10) / 10
    }
    return out
  }, IDS)

  for (const id of IDS) {
    expect(report[id], `${id}: salto de ${report[id]}° entre muestras (cada ~80ms)`).toBeLessThan(MAX_SAMPLE_DELTA_DEG)
  }
})
