import { test, expect } from '@playwright/test'

// Ítem 1 de .agents/memory/tasks/aquarium-collision-naturalness.md: mide "qué
// tan apretados" están los Pokémon (distancia al vecino más cercano entre
// centros de AABB mundial), aunque no lleguen a solaparse — complementa a
// pokemon-collision-overlap.spec.ts (solape real), no lo duplica.
//
// Umbrales calibrados con medición real (mismo criterio que el resto de la
// suite), NO adivinados. La media global NO es la señal: el valor esperado de
// vecino-más-cercano con 14 cuerpos al azar-uniforme en este tanque es ~2.1,
// y pre/post fix la media ronda ese valor. El bug era la COLA: pares
// específicos sistemáticamente a <0.5 (peor 0.05 — 5+ criaturas en la misma
// esquina, capturas audit-08/09) y grupos de 5-6 cuerpos sostenidos.
// Post-fix (espaciado de centros + exclusión estática + caps de radio) lo
// medido es: 0-1 pares transitorios a <1 por muestra (cruces de arco de dos
// lazos, corregidos por separateFromOthers en el frame siguiente), nunca
// grupos. De ahí los dos asserts de cola, contados en PARES (un par son 2
// especies — el umbral por especies se agotaba con un solo cruce):
// - "crowd": máximo 2 pares con NN < 1.0 EN LA MISMA muestra (el bug original
//   era el equivalente a 4-10 pares simultáneos sostenidos).
// - residual: máximo 4 pares-muestra con NN < 0.5 en toda la corrida.
const IDS = [
  'squirtle', 'psyduck', 'gyarados', 'lapras', 'blastoise', 'froakie',
  'goldeen', 'greninja', 'manaphy', 'oshawott', 'tentacool', 'tentacruel',
  'vaporeon', 'mudkip',
]

const CROWD_DISTANCE = 1.0
const MAX_CROWDED_PAIRS_PER_SAMPLE = 2
const CLOSE_PAIR_DISTANCE = 0.5
const MAX_CLOSE_PAIR_SAMPLES = 4

declare global {
  interface Window {
    __getPokemonWorldBox?: (id: string) => { min: number[]; max: number[] } | null
  }
}

test('los Pokémon no se amontonan: sin grupos de criaturas juntas ni pares pegados sistemáticos', async ({ page }) => {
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
    let crowdedPairs = 0
    const sampleDetails: string[] = []
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = centers[ids[i]]!
        const b = centers[ids[j]]!
        const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
        if (d < CROWD_DISTANCE) {
          crowdedPairs++
          sampleDetails.push(`${ids[i]}<->${ids[j]}=${d.toFixed(2)}`)
        }
        if (d < CLOSE_PAIR_DISTANCE) closePairs++
      }
    }
    details.push(`@sample${sample}: ${crowdedPairs} pares <${CROWD_DISTANCE}; ${sampleDetails.join(' ')}`)
    expect(
      crowdedPairs,
      `amontonamiento en sample ${sample}: ${crowdedPairs} pares con NN < ${CROWD_DISTANCE} simultáneos (límite ${MAX_CROWDED_PAIRS_PER_SAMPLE})`,
    ).toBeLessThanOrEqual(MAX_CROWDED_PAIRS_PER_SAMPLE)
  }

  console.log(details.join('\n'))
  expect(
    closePairs,
    `${closePairs} pares-muestra con NN < ${CLOSE_PAIR_DISTANCE} (límite ${MAX_CLOSE_PAIR_SAMPLES})`,
  ).toBeLessThanOrEqual(MAX_CLOSE_PAIR_SAMPLES)
})
