# Asset Audit — Acuario Virtual de Pokémon

## Assets ambientales incluidos

| ID | Nombre | Fuente | Licencia | Ruta optimizada final | Estado |
|---|---|---|---|---|---|---|
| atomic-wreck | Crashed Ship | Atomic Realm / itch.io | Custom (attribution required) | `public/models/environment/optimized/wreck.glb` | Optimizado |
| atomic-pirate-ship | Pirate Ship | Atomic Realm / itch.io | Custom (attribution required) | `public/models/environment/optimized/pirate-ship.glb` | Optimizado |
| atomic-chest | Chest | Atomic Realm / itch.io | Custom (attribution required) | `public/models/environment/optimized/chest.glb` | Optimizado |
| atomic-plant | Long Plant | Atomic Realm / itch.io | Custom (attribution required) | `public/models/environment/optimized/long-plant.glb` | Optimizado |
| atomic-anemone | Anemone | Atomic Realm / itch.io | Custom (attribution required) | `public/models/environment/optimized/anemone.glb` | Optimizado |
| atomic-coral | Small Coral | Atomic Realm / itch.io | Custom (attribution required) | `public/models/environment/optimized/coral-small.glb` | Optimizado |
| minipoly-reef-01 | Coral Reef Set | MiniPoly / Poly Pizza | CC0 | `public/models/environment/optimized/reef-01.glb` | PENDIENTE descarga manual |
| minipoly-reef-02 | Coral Reef Set2 | MiniPoly / Poly Pizza | CC-BY | `public/models/environment/optimized/reef-02.glb` | PENDIENTE descarga manual |
| minipoly-reef-03 | Coral Reef Set3 | MiniPoly / Poly Pizza | CC-BY | `public/models/environment/optimized/reef-03.glb` | PENDIENTE descarga manual |

## Resultados de optimización — Atomic Realm

Cada `.glb` de Atomic Realm contiene la escena completa del pack; se extrajo el mesh objetivo con `@gltf-transform/core` y se optimizó con `dedup`, `weld`, `prune` y compresión WebP.

| Asset | Original pack (KB) | Optimizado individual (KB) | Método |
|---|---|---|---|
| wreck | 733 | 272 | Extraer mesh + WebP |
| pirate-ship | 791 | 332 | Extraer mesh + WebP |
| long-plant | 1 639 | 79 | Extraer mesh + WebP |
| anemone | 513 | 53 | Extraer mesh + WebP |
| coral-small | 540 | 80 | Extraer mesh + WebP |
| chest | 559 | 54 | Extraer mesh + WebP |

**Total Atomic Realm optimizado: ~870 KB** (seis assets individuales).

## Dimensiones reales en escena (unscaled bounding boxes)

| Asset | Ancho X | Alto Y | Profundo Z |
|---|---|---|---|
| wreck | ~12.8 | ~12.4 | ~28.6 |
| pirate-ship | ~16.3 | ~21.7 | ~25.9 |
| long-plant | ~4.1 | ~7.4 | ~3.6 |
| anemone | ~3.5 | ~3.4 | ~3.7 |
| coral-small | ~2.8 | ~2.1 | ~3.4 |
| chest | ~3.5 | ~1.7 | ~2.3 |

En `src/data/environmentAssets.ts` se escalan a ~0.12–0.35 para encajar en `AQUARIUM_BOUNDS`.

## Notas

- MiniPoly assets aún no descargados; ver `docs/ASSET_DOWNLOAD.md`.
- Los `.glb` originales de Atomic Realm comparten la misma escena completa; el script `extract-atomic-assets.mjs` (temporal, no commiteado) extrajo el mesh de cada asset.
- Sin Draco ni Meshopt; se prefirió compatibilidad inmediata y decodificación nativa.
- Texturas comprimidas a WebP durante la optimización.
- Objetivo total de assets ambientales < 8 MB: cumplido.
- Assets descartados de esta iteración: `small_boat`, `submarine` (de Atomic Realm) y `chest_old`.

## Archivos faltantes

- `public/models/environment/optimized/reef-01.glb`
- `public/models/environment/optimized/reef-02.glb`
- `public/models/environment/optimized/reef-03.glb`
