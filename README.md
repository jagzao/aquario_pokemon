# Acuario Virtual de Pokémon

PWA mobile-first con un acuario 3D interactivo. Squirtle, Psyduck y Gyarados nadan de forma autónoma; puedes seleccionarlos con clic o touch para ver su información.

> Proyecto escolar no oficial, sin fines comerciales.

## Tecnologías

- React 19 + TypeScript estricto
- Vite
- Three.js + @react-three/fiber + @react-three/drei
- vite-plugin-pwa (instalable, offline)
- lucide-react (íconos)

## Instalación y ejecución

```bash
npm install
npm run dev       # desarrollo
npm run build     # build de producción (dist/)
npm run preview   # servir el build
npm run check     # typecheck + lint + build
```

## Deployment en Vercel

> ⚠️ **Regla de equipo:** no subir a Vercel hasta que el usuario dé la indicación explícita.
> Esto evita publicar cambios en la URL pública antes de revisión final.

1. Sube el repositorio a GitHub.
2. En Vercel: **New Project** → importa el repo.
3. Framework preset: **Vite** (detectado automáticamente).
4. Build command: `npm run build` · Output directory: `dist`.
5. Sin variables de entorno ni funciones serverless.
6. Solo ejecutar deploy cuando el usuario lo autorice.

## Modelos 3D

Los GLB se colocan manualmente en:

```
public/models/pokemon/squirtle.glb
public/models/pokemon/psyduck.glb
public/models/pokemon/gyarados.glb
```

Si un GLB falta o falla, se muestra un fallback procedural y la app sigue funcionando. Ver [docs/ASSET_SETUP.md](docs/ASSET_SETUP.md) para descarga, licencias y optimización.

## Agregar un nuevo Pokémon

1. Agrega su entrada en `src/data/pokemon.ts` (`POKEMON_LIST`), con stats, `model` y `movement`.
2. Coloca el GLB en `public/models/pokemon/<id>.glb`.
3. Registra la licencia en `public/licenses/models.json` y `src/data/modelLicenses.ts`.
4. (Opcional) agrega un caso en `ProceduralPokemonFallback.tsx`.

## Escala y orientación

En `src/data/pokemon.ts`, dentro de `model`:

- `scale`: tamaño relativo en escena.
- `rotation`: `[x, y, z]` en radianes; útil si el modelo no mira hacia −Z.
- `initialPosition`: punto de partida dentro del acuario.

## Optimizar GLB

```bash
npx @gltf-transform/cli inspect modelo.glb

npx @gltf-transform/cli optimize \
  modelo-original.glb \
  public/models/pokemon/modelo.glb \
  --texture-compress webp
```

Objetivos: < 2 MB por modelo, texturas ≤ 1024 px.

## Limitaciones conocidas

- Solo 3 de 15 Pokémon disponibles en el MVP.
- Sin animación skeletal si el GLB no la incluye (se simula con movimiento procedural).
- Sin sonido (propiedad `audioPath` preparada pero sin uso).
- La calidad se reduce automáticamente en móviles (sin sombras, menos partículas).
- Compatibilidad orientada a navegadores modernos con WebGL.

## Fábrica de software autónoma

Pipeline de agentes en `.claude/skills/` + `.agents/`:

```
node .agents/scripts/new-feature.js <slug>   # inicia workflow
/spec              # historia de usuario → spec refinada (guarda en .agents/memory/tasks/)
/auto-implement    # implementa la spec (typecheck + lint)
/quality-runner    # typecheck → lint → build → e2e Playwright → auto-fix loop → reporte
node .agents/scripts/check-next-step.js      # estado del pipeline
```

Tests e2e: `npm run test:e2e` (levanta `vite preview` solo, desktop + Pixel 7). Evidencias: `node .agents/scripts/capture-evidence.mjs` con preview activo.

## Créditos

Pokémon y sus personajes pertenecen a sus respectivos propietarios. Modelos 3D de sus respectivos autores según [public/licenses/models.json](public/licenses/models.json) y el diálogo de créditos de la app. Ver [docs/ATTRIBUTIONS.md](docs/ATTRIBUTIONS.md).
