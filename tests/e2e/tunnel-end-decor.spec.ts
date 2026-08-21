import { test, expect } from '@playwright/test'
import { TUNNEL_CURVE, TOUR_T_MIN, TOUR_T_MAX } from '../../src/behaviors/tunnelPath'
import { ENVIRONMENT_ASSETS } from '../../src/data/environmentAssets'

// Ítem 3 de .agents/memory/tasks/aquarium-collision-naturalness.md (fix 3):
// bloquea la propiedad de DATOS que hace que cada extremo del recorrido en
// Explorar tenga remate — al menos un asset de decoración a <=2.5u del punto
// real de la curva en TOUR_T_MIN y en TOUR_T_MAX. Mismo espíritu que el test
// de rotationOffset: datos, no física en vivo.
//
// Nota: las posiciones del data se empujan fuera del corredor del túnel al
// renderizar (EnvironmentAssetModel, pushOutOfTunnelXZ 0.6) — hasta ~0.8u de
// desplazamiento; el umbral 2.5 lo absorbe.
const END_CLEARANCE = 2.5

test('ambos extremos del túnel tienen decoración de remate cerca', () => {
  const ends: Array<[string, number]> = [
    ['TOUR_T_MIN', TOUR_T_MIN],
    ['TOUR_T_MAX', TOUR_T_MAX],
  ]
  const problems: string[] = []
  for (const [label, t] of ends) {
    const p = TUNNEL_CURVE.getPointAt(t)
    const nearest = Math.min(...ENVIRONMENT_ASSETS.map((a) => Math.hypot(a.position[0] - p.x, a.position[2] - p.z)))
    if (nearest > END_CLEARANCE) problems.push(`${label}: decor más cercana a ${nearest.toFixed(2)}u (máximo ${END_CLEARANCE})`)
  }
  expect(problems, problems.join('\n')).toEqual([])
})
