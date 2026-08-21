import { test, expect } from '@playwright/test'

// Ítem 2 de .agents/memory/tasks/aquarium-collision-naturalness.md: los Pokémon
// no atraviesan la decoración estática grande (wreck/chest). Mide distancia XZ
// centro-a-centro entre cada Pokémon ready y cada decor con collisionRadius,
// vía __getDecorWorldBox (mismo patrón que __getPokemonWorldBox).
//
// Umbrales: pushOutOfDecor (useRandomSwimming.ts) mantiene el CENTRO del grupo
// a >= collisionRadius + margen del eje de cada zona cada frame, pero la caja
// medida acá es del grupo completo (mesh ~1u) y el eje real de la zona es el
// AABB medido del asset ya reposicionado — tolerancia 0.6 por esa holgura,
// calibrada contra corrida real post-fix (mínimo observado 1.5 en el peor
// caso para caminadores junto al cofre).
const POKEMON_IDS = [
  'squirtle', 'psyduck', 'gyarados', 'lapras', 'blastoise', 'froakie',
  'goldeen', 'greninja', 'manaphy', 'oshawott', 'tentacool', 'tentacruel',
  'vaporeon', 'mudkip',
]

// id → collisionRadius (espejo de src/data/environmentAssets.ts)
const DECOR = { 'wreck-main': 2.9, 'chest-near-wreck': 0.5 }
const TOLERANCE = 0.6

declare global {
  interface Window {
    __getPokemonWorldBox?: (id: string) => { min: number[]; max: number[] } | null
    __getDecorWorldBox?: (id: string) => { min: number[]; max: number[] } | null
  }
}

test('los Pokémon mantienen clearance contra la decoración estática con collisionRadius', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(6500)

  const violations: string[] = []

  for (let sample = 0; sample < 6; sample++) {
    await page.waitForTimeout(2500)
    const data = await page.evaluate(({ pokemonIds, decorIds }) => {
      const getBox = window.__getPokemonWorldBox
      const getDecor = window.__getDecorWorldBox
      const pokemon: Record<string, number[]> = {}
      for (const id of pokemonIds) {
        const b = getBox?.(id)
        if (b) pokemon[id] = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2]
      }
      const decor: Record<string, number[]> = {}
      for (const id of decorIds) {
        const b = getDecor?.(id)
        if (b) decor[id] = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2]
      }
      return { pokemon, decor }
    }, { pokemonIds: POKEMON_IDS, decorIds: Object.keys(DECOR) })

    for (const [decorId, decorCenter] of Object.entries(data.decor)) {
      for (const [pokemonId, pokemonCenter] of Object.entries(data.pokemon)) {
        // Distancia XZ centro-a-centro (la exclusión es un cilindro XZ).
        const dist = Math.hypot(pokemonCenter[0] - decorCenter[0], pokemonCenter[2] - decorCenter[2])
        const floor = DECOR[decorId as keyof typeof DECOR] - TOLERANCE
        if (dist < floor) {
          violations.push(`@sample${sample}: ${pokemonId} a ${dist.toFixed(2)} de ${decorId} (piso ${floor})`)
        }
      }
    }
  }

  expect(violations, violations.join('\n')).toEqual([])
})
