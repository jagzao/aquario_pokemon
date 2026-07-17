/**
 * Clasificación de capacidades de los modelos según la auditoría real
 * (scripts/audit-pokemon-models.mjs → docs/POKEMON_MODEL_AUDIT.md).
 *
 * LEVEL_A: skeleton + skin + clips · LEVEL_B: skeleton + skin sin clips ·
 * LEVEL_C: sin skeleton (solo animación de objeto completo) · LEVEL_D: roto o faltante.
 */
export type PokemonModelCapability = {
  id: string
  level: 'A' | 'B' | 'C' | 'D'
  hasSkin: boolean
  hasSkeleton: boolean
  boneNames: string[]
  animationNames: string[]
  hasMorphTargets: boolean
  notes: string[]
}

export const POKEMON_CAPABILITIES: Record<string, PokemonModelCapability> = {
  squirtle: {
    id: 'squirtle',
    level: 'B',
    hasSkin: true,
    hasSkeleton: true,
    boneNames: [
      'Waist_03', 'Head_01', 'Jaw_06',
      'LArm_08', 'LForeArm_09', 'LHand_010',
      'RArm_024', 'RForeArm_025', 'RHand_026',
      'LThigh_018', 'LLeg_019', 'LFoot_020',
      'RThigh_034', 'RLeg_035', 'RFoot_036',
      'Tail1_040', 'Tail2_041', 'Tail3_042',
    ],
    animationNames: [],
    hasMorphTargets: false,
    notes: [
      '47 huesos, sin clips: brazadas y pataleo procedurales (src/behaviors/proceduralBones.ts).',
      'Clips pendientes de crear en Blender: Idle, Swim, Turn, InspectGlass, React.',
    ],
  },
  psyduck: {
    id: 'psyduck',
    level: 'B',
    hasSkin: true,
    hasSkeleton: true,
    boneNames: [
      'Waist_00', 'Spine_026', 'Head_027',
      'LArm_037', 'LForeArm_038', 'LHand_039',
      'RArm_048', 'RForeArm_049', 'RHand_050',
      'LThigh_05', 'LFoot_06', 'RThigh_014', 'RFoot_015',
      'Tail1_023', 'Tail2_024', 'FeelerA_029', 'LowerJaw_032', 'UpperJaw_034',
    ],
    animationNames: [],
    hasMorphTargets: false,
    notes: [
      '61 huesos, sin clips: pataleo y braceo procedurales (src/behaviors/proceduralBones.ts).',
      'Clips pendientes de crear en Blender: IdleFloat, Paddle, Walk, RiseToSurface, Dive, LookAround, React.',
    ],
  },
  gyarados: {
    id: 'gyarados',
    level: 'C',
    hasSkin: false,
    hasSkeleton: false,
    boneNames: [],
    animationNames: [],
    hasMorphTargets: false,
    notes: [
      'Sin skeleton (malla rígida, Draco): solo animación procedural del grupo completo (curvas amplias, ondulación de guiñada/alabeo).',
      'La deformación serpentina real requiere un modelo riggeado; candidato a reemplazo futuro.',
      'Clips deseados si se consigue modelo riggeado: IdleSerpentine, SwimSerpentine, WideTurn, Rise, Descend, ThreatDisplay, React.',
    ],
  },
  greninja: {
    id: 'greninja',
    level: 'D',
    hasSkin: false,
    hasSkeleton: false,
    boneNames: [],
    animationNames: [],
    hasMorphTargets: false,
    notes: [
      'Modelo no presente en el repositorio: no se renderiza.',
      'Comportamiento preparado en src/behaviors/useGreninjaBehavior.ts para cuando exista el GLB.',
    ],
  },
}
