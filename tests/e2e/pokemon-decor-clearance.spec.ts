import { test, expect } from '@playwright/test'

// Ítem 2 de .agents/memory/tasks/aquarium-collision-naturalness.md: los Pokémon
// no atraviesan la decoración estática grande (wreck/chest). Mide el SOLAPE XZ
// real entre AABBs (Pokémon vs decor) vía __getDecorWorldBox /
// __getPokemonWorldBox — solape AABB-AABB (no centro-a-centro): el centro del
// AABB de un cuerpo largo (Gyarados) se descuelga del group.position que la
// física corrige, y el collisionRadius (cilindro) sobre-estima el AABB del
// asset en sus esquinas (malla rotada dentro de su caja).
//
// Tolerancia 0.5: la física garantiza centro a >= collisionRadius con margen
// anisotrópico y sondas cabeza/cola (pushOutOfDecor/pushBodyOutOfDecor); un
// solape aparente acotado viene de esquinas del AABB del asset que la malla
// rotada no llena (calibrado contra corrida post-fix).
const POKEMON_IDS = [
  'squirtle',
  'psyduck',
  'gyarados',
  'lapras',
  'blastoise',
  'froakie',
  'goldeen',
  'greninja',
  'manaphy',
  'oshawott',
  'tentacool',
  'tentacruel',
  'vaporeon',
  'mudkip',
]

// id → collisionRadius (espejo de src/data/environmentAssets.ts)
const DECOR = { 'wreck-main': 2.9, 'chest-near-wreck': 0.5 }
const TOLERANCE = 0.5

declare global {
  interface Window {
    __getPokemonWorldBox?: (id: string) => { min: number[]; max: number[] } | null
    __getDecorWorldBox?: (id: string) => { min: number[]; max: number[] } | null
  }
}

function overlapXZ(a: { min: number[]; max: number[] }, b: { min: number[]; max: number[] }): number {
  // 0 si los AABBs no se solapan en XZ; si no, profundidad de solape (min de
  // las profundidades por eje — hasta dónde hay que retroceder para separar).
  const ox = Math.min(a.max[0], b.max[0]) - Math.max(a.min[0], b.min[0])
  const oz = Math.min(a.max[2], b.max[2]) - Math.max(a.min[2], b.min[2])
  if (ox <= 0 || oz <= 0) return 0
  return Math.min(ox, oz)
}

test('los Pokémon mantienen clearance contra la decoración estática con collisionRadius', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(6500)

  const violations: string[] = []

  for (let sample = 0; sample < 6; sample++) {
    await page.waitForTimeout(2500)
    const data = await page.evaluate(
      ({ pokemonIds, decorIds }) => {
        const getBox = window.__getPokemonWorldBox
        const getDecor = window.__getDecorWorldBox
        const pokemon: Record<string, { min: number[]; max: number[] }> = {}
        for (const id of pokemonIds) {
          const b = getBox?.(id)
          if (b) pokemon[id] = b
        }
        const decor: Record<string, { min: number[]; max: number[] }> = {}
        for (const id of decorIds) {
          const b = getDecor?.(id)
          if (b) decor[id] = b
        }
        return { pokemon, decor }
      },
      { pokemonIds: POKEMON_IDS, decorIds: Object.keys(DECOR) },
    )

    for (const [decorId, decorBox] of Object.entries(data.decor)) {
      for (const [pokemonId, pokemonBox] of Object.entries(data.pokemon)) {
        const overlap = overlapXZ(pokemonBox, decorBox)
        if (overlap > TOLERANCE) {
          violations.push(
            `@sample${sample}: ${pokemonId} solapa ${overlap.toFixed(2)}u a ${decorId} (tolerancia ${TOLERANCE})`,
          )
        }
      }
    }
  }

  expect(violations, violations.join('\n')).toEqual([])
})
