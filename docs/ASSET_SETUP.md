# Configuración de modelos 3D

Los GLB no se incluyen en el repo por licencias. Proceso para integrarlos:

## 1. Descargar manualmente

Busca cada modelo en Sketchfab (u otra fuente con licencia clara) y descárgalo con tu cuenta. Formatos aceptados: `.glb`, `.gltf` + `.bin` + texturas.

## 2. Verificar la licencia

- Solo usar modelos con licencia que permita redistribución con atribución (CC-BY, CC0).
- No usar modelos extraídos de videojuegos (ripped assets).
- Si la licencia no es clara, no usar el modelo.

## 3. Guardar evidencia

Guarda el `license.txt` que incluye Sketchfab (o captura de la página del modelo) en `docs/evidence/licenses/`.

## 4. Abrir en Blender (si es necesario)

Si el modelo viene como `.gltf`/`.fbx` o mal orientado: **File → Import**.

## 5. Corregir orientación

El código asume que el modelo mira hacia **−Z**. Si no, rota el objeto en Blender (o ajusta `model.rotation` en `src/data/pokemon.ts`).

## 6. Aplicar transforms

En Blender: `Ctrl+A → All Transforms` para congelar escala/rotación.

## 7. Reducir polígonos

Modifier **Decimate** si el modelo supera ~50k tris. Objetivo: < 2 MB por GLB.

## 8. Exportar como GLB

**File → Export → glTF 2.0**, formato `glTF Binary (.glb)`, incluir solo lo necesario.

## 9. Optimizar con glTF Transform

```bash
npx @gltf-transform/cli inspect modelo.glb

npx @gltf-transform/cli optimize \
  modelo-original.glb \
  public/models/pokemon/modelo.glb \
  --texture-compress webp
```

Texturas máximas 1024 px. Verificar de nuevo con `inspect`.

## 10. Completar models.json

Actualiza `public/licenses/models.json` y `src/data/modelLicenses.ts` con autor, licencia y URL reales.

## Destinos finales

```
public/models/pokemon/squirtle.glb
public/models/pokemon/psyduck.glb
public/models/pokemon/gyarados.glb
```

Si un GLB falta, la app muestra un fallback procedural — no bloquea nada.
