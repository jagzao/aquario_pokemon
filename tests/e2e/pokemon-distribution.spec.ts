import { test, expect } from '@playwright/test'

// Ítem 1 de .agents/memory/tasks/aquarium-collision-naturalness.md: mide "qué
// tan apretados" están los Pokémon (distancia al vecino más cercano entre
// centros de AABB mundial), aunque no lleguen a solaparse — complementa a
// pokemon-collision-overlap.spec.ts (solape real), no lo duplica.
//
// Umbrales calibrados con medición real (mismo criterio que el resto de la
// suite), NO adivinados. La media global NO es la señal: el valor esperado de
// vecino-más-cercano con 14 cuerpos distribuidos al azar-uniforme en este
// tanque es ~2.1, y tanto pre como post fix la media ronda ese valor
// (2.19 vs 2.29-2.40). El bug era la COLA: pares específicos sistemáticamente
// a <0.5 (peor 0.05 — 5+ criaturas en la misma esquina, capturas audit-08/09).
// Post-fix los pares <0.5 son esporádicos y aislados (0-2 por corrida de 15
// muestras). De ahí los dos asserts de cola:
// - "crowd": máximo 2 especies con NN < 1.0 EN LA MISMA muestra (baseline
//   tenía muestras con 3+ amontonadas simultáneas).
// - residual: máximo 4 pares-muestra con NN < 0.5 en toda la corrida.
const IDS = [
  'squirtle', 'psyduck', 'gyarados', 'lapras', 'blastoise', 'froakie',
  'goldeen', 'greninja', 'manaphy', 'oshawott', 'tentacool', 'tentacruel',
  'vaporeon', 'mudkip',
]

const CROWD_DISTANCE = 1.0
const MAX_CROWDED_PER_SAMPLE = 2
const CLOSE_PAIR_DISTANCE = 0.5
const MAX_CLOSE_PAIR_SAMPLES = 4

declare global {
  interface Window {
    __getPokemonWorldBox?: (id: string) => { min: number[]; max: number[] } | null
  }
}

test('los Pokémon no se amontonan: sin grupos de 3+ criaturas juntas ni pares pegados sistemáticos', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(6500)

  let closePairs = 0
  const details: string[] = []

  for (let sample = 0; sample < 10; sample++) {
    await page.waitForTimeout(2000)
    const centers = await page.evaluate((ids) => {
      const fn = window.__getPokemonWorldBox
      const out: Record<string, number[] | null> = {}
      for (const id of ids) {
        const b = fn ? fn(id) : null
        out[id] = b ? [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2] : null
      }
      return out
    }, IDS)

    const ids = Object.keys(centers).filter((id) => centers[id] !== null)
    let crowded = 0
    const crowdedIds: string[] = []
    for (const id of ids) {
      let best = Infinity
      let bestOther = ''
      for (const other of ids) {
        if (other === id) continue
        const a = centers[id]!
        const b = centers[other]!
        const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
        if (d < best) {
          best = d
          bestOther = other
        }
      }
      if (best < Infinity && best < CROWD_DISTANCE) crowded++
      if (best < Infinity && best < CLOSE_PAIR_DISTANCE) {
        closePairs++
        crowdedIds.push(`${id}<->${bestOther}=${best.toFixed(2)}`)
      }
      if (best < CROWD_DISTANCE) crowdedIds.push(`${id} NN=${best.toFixed(2)}`)
    }
    details.push(`@sample${sample}: ${crowded} apiñados <${CROWD_DISTANCE}; ${crowdedIds.join(' ')}`)
    expect(
      crowded,
      `amontonamiento en sample ${sample}: ${crowded} especies con NN < ${CROWD_DISTANCE} simultáneas (límite ${MAX_CROWDED_PER_SAMPLE})`,
    ).toBeLessThanOrEqual(MAX_CROWDED_PER_SAMPLE)
  }

  console.log(details.join('\n'))
  expect(
    closePairs,
    `${closePairs} pares-muestra con NN < ${CLOSE_PAIR_DISTANCE} (límite ${MAX_CLOSE_PAIR_SAMPLES})`,
  ).toBeLessThanOrEqual(MAX_CLOSE_PAIR_SAMPLES)
})
