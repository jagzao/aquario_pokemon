import { test, expect } from '@playwright/test'
import { POKEMON_LIST } from '../../src/data/pokemon'

// Regresión de datos para los valores de rotationOffset calibrados a mano en la
// sesión de holographic-followup. No es un test de física: bloquea que un cambio
// futuro en pokemon.ts no pise estos offsets sin querer.

test('rotationOffset calibrado a mano no se pisa sin querer', () => {
  const offsets = Object.fromEntries(POKEMON_LIST.map((p) => [p.id, p.model.rotationOffset]))

  expect(offsets.squirtle).toEqual([0, -Math.PI / 2, 0])
  expect(offsets.psyduck).toEqual([0, Math.PI / 2, 0])
  expect(offsets.gyarados).toEqual([0, Math.PI / 2, 0])
  expect(offsets.lapras).toEqual([0, Math.PI, 0])
  expect(offsets.greninja).toEqual([0, Math.PI, 0])
  expect(offsets.blastoise).toEqual([0, Math.PI, 0])
  expect(offsets.vaporeon).toEqual([0, Math.PI, 0])
  expect(offsets.mudkip).toEqual([0, Math.PI, 0])
  expect(offsets.oshawott).toEqual([0, Math.PI, 0])
  expect(offsets.froakie).toEqual([0, Math.PI, 0])
  expect(offsets.goldeen).toEqual([0, Math.PI, 0])
  expect(offsets.tentacool).toEqual([0, Math.PI, 0])
  expect(offsets.tentacruel).toEqual([0, Math.PI, 0])
  expect(offsets.manaphy).toEqual([0, Math.PI, 0])
})
