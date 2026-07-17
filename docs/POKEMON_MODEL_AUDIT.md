# Auditoría de modelos de Pokémon

Generado por `scripts/audit-pokemon-models.mjs` — 2026-07-17

| Pokémon | Archivo | Meshes | Skin | Huesos | Animaciones | Morph Targets | Tamaño | Resultado |
|---|---|---:|---|---:|---:|---:|---:|---|
| Gyarados | gyarados.glb | 5 | No | 0 | 0 | 0 | 478 KB | LEVEL_C |
| Psyduck | psyduck.glb | 4 | Sí | 61 | 0 | 0 | 75 KB | LEVEL_B |
| Squirtle | squirtle.glb | 2 | Sí | 47 | 0 | 0 | 131 KB | LEVEL_B |

Niveles: **A** = skeleton + skin + clips · **B** = skeleton + skin sin clips · **C** = sin skeleton (animación de objeto completo) · **D** = roto/incompatible.

## Gyarados (`gyarados.glb`)

- Nivel: **LEVEL_C**
- Bounding box (tamaño original): 14.31 × 5.14 × 8.56
- Texturas: 4 · Extensiones: KHR_draco_mesh_compression
- Animaciones: — (ninguna)
- Skins: — (ninguno)
- Huesos (0): —
- Materiales: Material.001, eyes, skin, PaletteMaterial001, PaletteMaterial002
- Nodos (5): Object_2, Object_3, Object_4, Object_6, Object_10

## Psyduck (`psyduck.glb`)

- Nivel: **LEVEL_B**
- Bounding box (tamaño original): 112.87 × 102.65 × 102.61
- Texturas: 3 · Extensiones: KHR_draco_mesh_compression
- Animaciones: — (ninguna)
- Skins: skin_0
- Huesos (61): _rootJoint, 001 pm0054_00_01, 002 Origin_02, 003 Waist_00, 004 Hips_03, 005 EndHips_04, 006 LThigh_05, 007 LFoot_06, 008 EndLFoot_07, 009 LToeA_08, 010 EndLToeA_09, 011 LToeB_010, 012 EndLToeB_011, 013 LToeC_012, 014 EndLToeC_013, 015 RThigh_014, 016 RFoot_015, 017 EndRFoot_016, 018 RToeA_017, 019 EndRToeA_018, 020 RToeB_019, 021 EndRToeB_020, 022 RToeC_021, 023 EndRToeC_022, 024 Tail1_023, 025 Tail2_024, 026 EndTail2_025, 027 Spine_026, 028 Head_027, 029 EndHead_028 … (+31)
- Materiales: Body01, material, LIris
- Nodos (65): _rootJoint, Object_6, Object_7, Object_8, Object_9, 001 pm0054_00_01, 002 Origin_02, 003 Waist_00, 004 Hips_03, 005 EndHips_04, 006 LThigh_05, 007 LFoot_06, 008 EndLFoot_07, 009 LToeA_08, 010 EndLToeA_09, 011 LToeB_010, 012 EndLToeB_011, 013 LToeC_012, 014 EndLToeC_013, 015 RThigh_014, 016 RFoot_015, 017 EndRFoot_016, 018 RToeA_017, 019 EndRToeA_018, 020 RToeB_019 … (+40)

## Squirtle (`squirtle.glb`)

- Nivel: **LEVEL_B**
- Bounding box (tamaño original): 37.14 × 43.94 × 47.49
- Texturas: 2 · Extensiones: KHR_draco_mesh_compression
- Animaciones: — (ninguna)
- Skins: skin_0
- Huesos (47): _rootJoint, pm0007_00_00, Origin_02, Waist_03, EndWaist_04, Head_01, EndHead_05, Jaw_06, EndJaw_07, LArm_08, LForeArm_09, LHand_010, EndLHand_011, LFingerA_012, EndLFingerA_013, LFingerB_014, EndLFingerB_015, LFingerC_016, EndLFingerC_017, LThigh_018, LLeg_019, LFoot_020, EndLFoot_021, LToe_022, EndLToe_023, RArm_024, RForeArm_025, RHand_026, EndRHand_027, RFingerA_028 … (+17)
- Materiales: Material_60, Material_61
- Nodos (49): _rootJoint, Object_6, Object_7, pm0007_00_00, Origin_02, Waist_03, EndWaist_04, Head_01, EndHead_05, Jaw_06, EndJaw_07, LArm_08, LForeArm_09, LHand_010, EndLHand_011, LFingerA_012, EndLFingerA_013, LFingerB_014, EndLFingerB_015, LFingerC_016, EndLFingerC_017, LThigh_018, LLeg_019, LFoot_020, EndLFoot_021 … (+24)

## Greninja

No existe modelo en el repositorio. Comportamiento preparado en `src/behaviors/useGreninjaBehavior.ts` pero sin render en producción.

## Blender

`blender --version` no está disponible en este entorno. Las animaciones se implementan de forma procedural en Three.js. Clips pendientes de crear en Blender cuando esté disponible: ver `src/data/pokemonCapabilities.ts` (notes).
