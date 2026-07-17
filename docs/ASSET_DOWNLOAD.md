# Archivos ambientales pendientes de descarga

## Instrucciones

1. Descarga cada paquete desde su fuente oficial.
2. Extrae los archivos .gltf/.bin/texturas en las carpetas `source` indicadas.
3. Ejecuta los comandos de optimización.
4. Coloca los GLB resultantes en `public/models/environment/optimized/`.
5. Actualiza `docs/ASSET_AUDIT.md` con pesos y estadísticas.

---

## Atomic Realm — Ocean Assets – Starter Pack

Fuente: https://atomicrealm.itch.io/ocean-assets-starter-pack

Licencia: gratuita para comercial y no comercial, permite modificar, requiere atribución, **prohibido redistribuir o revender**.

Archivos originales esperados (cada `.glb` contiene la escena completa del pack; el mesh objetivo se extrae con `@gltf-transform/core` antes de optimizar):

| Asset | Mesh interno | GLB origen (pack externo) | GLB optimizado final |
|---|---|---|---|---|
| Crashed Ship | `crashed_ship_mesh` | `[AR] Ocean Assets - Starter Pack/3. Models/gltf/crashed_ship.glb` | `public/models/environment/optimized/wreck.glb` |
| Pirate Ship | `pirate_Ship_mesh` | `[AR] Ocean Assets - Starter Pack/3. Models/gltf/pirate_ship.glb` | `public/models/environment/optimized/pirate-ship.glb` |
| Chest | `chest_bottom_mesh` | `[AR] Ocean Assets - Starter Pack/3. Models/gltf/chest.glb` | `public/models/environment/optimized/chest.glb` |
| Long Plant | `long_plant_mesh` | `[AR] Ocean Assets - Starter Pack/3. Models/gltf/long_plant.glb` | `public/models/environment/optimized/long-plant.glb` |
| Anemone | `anemonie_mesh` | `[AR] Ocean Assets - Starter Pack/3. Models/gltf/anemonie.glb` | `public/models/environment/optimized/anemone.glb` |
| Small Coral | `small_coral_mesh` | `[AR] Ocean Assets - Starter Pack/3. Models/gltf/small_coral.glb` | `public/models/environment/optimized/coral-small.glb` |

> Nota: no copiar los `.glb` tal cual a `public/`; cada uno pesa ~0.5–1.7 MB e incluye **toda** la escena. El script de extracción individual (ver `docs/ASSET_AUDIT.md`) genera un GLB limpio por asset.

Comandos sugeridos para inspeccionar y extraer:

```bash
npx gltf-transform inspect "[AR] Ocean Assets - Starter Pack/3. Models/gltf/crashed_ship.glb"

# Extraer el mesh objetivo y optimizarlo (dedup, weld, prune, WebP)
node scripts/extract-atomic-assets.mjs
```

Si algún modelo sigue pesado (> 1 MB), probar:

```bash
npx gltf-transform meshopt input.glb output.glb --level medium
```

---

## MiniPoly — Coral Reef Kit (Poly Pizza)

Fuente: https://poly.pizza/u/minipoly

Assets exactos a descargar:

| Asset | Licencia | Página | Archivo origen | GLB optimizado final |
|---|---|---|---|---|
| Coral Reef Set | CC0 | https://poly.pizza/m/74GL45Fvdh | `Coral Reef Set.gltf` + `.bin` + texturas | `public/models/environment/optimized/reef-01.glb` |
| Coral Reef Set2 | CC-BY | https://poly.pizza/m/HdrPoAyuCJ | `Coral Reef Set2.gltf` + `.bin` + texturas | `public/models/environment/optimized/reef-02.glb` |
| Coral Reef Set3 | CC-BY | https://poly.pizza/m/UyswwdHFiL | `Coral Reef Set3.gltf` + `.bin` + texturas | `public/models/environment/optimized/reef-03.glb` |

Comandos sugeridos:

```bash
npx gltf-transform optimize \
  "public/models/environment/source/minipoly/Coral Reef Set.gltf" \
  public/models/environment/optimized/reef-01.glb \
  --texture-compress webp

npx gltf-transform optimize \
  "public/models/environment/source/minipoly/Coral Reef Set2.gltf" \
  public/models/environment/optimized/reef-02.glb \
  --texture-compress webp

npx gltf-transform optimize \
  "public/models/environment/source/minipoly/Coral Reef Set3.gltf" \
  public/models/environment/optimized/reef-03.glb \
  --texture-compress webp
```

---

## Verificación

Después de colocar los GLB:

```bash
npm run check
npm run test:e2e
```

Comprobar en consola del navegador que no hay errores 404 de `.bin` ni texturas.

## Nota importante

Los modelos ambientales ya están integrados en el código (`EnvironmentModels.tsx`). Si faltan archivos, la aplicación sigue funcionando: omite el asset faltante sin romper la escena.
