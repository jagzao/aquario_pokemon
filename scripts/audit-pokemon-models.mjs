#!/usr/bin/env node
/**
 * audit-pokemon-models.mjs
 * Inspecciona los GLB de public/models/pokemon/ leyendo el chunk JSON del
 * contenedor GLB (sin dependencias) y genera docs/POKEMON_MODEL_AUDIT.md.
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { join, basename } from 'node:path'

const MODELS_DIR = 'public/models/pokemon'
const OUT = 'docs/POKEMON_MODEL_AUDIT.md'

function parseGlbJson(buf) {
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('No es un GLB (magic inválido)')
  const jsonLen = buf.readUInt32LE(12)
  if (buf.readUInt32LE(16) !== 0x4e4f534a) throw new Error('Primer chunk no es JSON')
  return JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'))
}

function audit(file) {
  const buf = readFileSync(file)
  const gltf = parseGlbJson(buf)
  const meshes = gltf.meshes ?? []
  const skins = gltf.skins ?? []
  const animations = gltf.animations ?? []
  const nodes = gltf.nodes ?? []
  const materials = gltf.materials ?? []
  const accessors = gltf.accessors ?? []

  const morphTargets = meshes.reduce(
    (sum, m) => sum + m.primitives.reduce((s, p) => s + (p.targets?.length ?? 0), 0),
    0,
  )
  const boneNames = [...new Set(skins.flatMap((s) => s.joints.map((j) => nodes[j]?.name ?? `node_${j}`)))]

  // bounding box global aproximado: min/max de accessors POSITION
  let min = [Infinity, Infinity, Infinity]
  let max = [-Infinity, -Infinity, -Infinity]
  for (const m of meshes) {
    for (const p of m.primitives) {
      const acc = accessors[p.attributes?.POSITION]
      if (acc?.min && acc?.max) {
        min = min.map((v, i) => Math.min(v, acc.min[i]))
        max = max.map((v, i) => Math.max(v, acc.max[i]))
      }
    }
  }
  const size = min[0] === Infinity ? null : max.map((v, i) => v - min[i])

  const level =
    meshes.length === 0
      ? 'D'
      : skins.length > 0 && animations.length > 0
        ? 'A'
        : skins.length > 0
          ? 'B'
          : 'C'

  return {
    file: basename(file),
    bytes: statSync(file).size,
    meshCount: meshes.length,
    hasSkin: skins.length > 0,
    boneCount: boneNames.length,
    boneNames,
    animCount: animations.length,
    animNames: animations.map((a, i) => a.name ?? `clip_${i}`),
    morphTargets,
    materialNames: materials.map((m, i) => m.name ?? `mat_${i}`),
    nodeNames: nodes.map((n, i) => n.name ?? `node_${i}`),
    skinNames: skins.map((s, i) => s.name ?? `skin_${i}`),
    texCount: (gltf.textures ?? []).length,
    size,
    extensions: gltf.extensionsUsed ?? [],
    level,
  }
}

const files = readdirSync(MODELS_DIR).filter((f) => f.endsWith('.glb'))
const results = files.map((f) => audit(join(MODELS_DIR, f)))

const kb = (b) => `${(b / 1024).toFixed(0)} KB`
const fmt = (v) => (v ? v.map((n) => n.toFixed(2)).join(' × ') : 'n/d')

let md = `# Auditoría de modelos de Pokémon

Generado por \`scripts/audit-pokemon-models.mjs\` — ${new Date().toISOString().slice(0, 10)}

| Pokémon | Archivo | Meshes | Skin | Huesos | Animaciones | Morph Targets | Tamaño | Resultado |
|---|---|---:|---|---:|---:|---:|---:|---|
`
for (const r of results) {
  const name = r.file.replace('.glb', '')
  md += `| ${name[0].toUpperCase() + name.slice(1)} | ${r.file} | ${r.meshCount} | ${r.hasSkin ? 'Sí' : 'No'} | ${r.boneCount} | ${r.animCount} | ${r.morphTargets} | ${kb(r.bytes)} | LEVEL_${r.level} |\n`
}

md += `
Niveles: **A** = skeleton + skin + clips · **B** = skeleton + skin sin clips · **C** = sin skeleton (animación de objeto completo) · **D** = roto/incompatible.

`
for (const r of results) {
  const name = r.file.replace('.glb', '')
  md += `## ${name[0].toUpperCase() + name.slice(1)} (\`${r.file}\`)

- Nivel: **LEVEL_${r.level}**
- Bounding box (tamaño original): ${fmt(r.size)}
- Texturas: ${r.texCount} · Extensiones: ${r.extensions.join(', ') || 'ninguna'}
- Animaciones: ${r.animNames.length ? r.animNames.join(', ') : '— (ninguna)'}
- Skins: ${r.skinNames.join(', ') || '— (ninguno)'}
- Huesos (${r.boneCount}): ${r.boneNames.slice(0, 30).join(', ') || '—'}${r.boneNames.length > 30 ? ` … (+${r.boneNames.length - 30})` : ''}
- Materiales: ${r.materialNames.join(', ') || '—'}
- Nodos (${r.nodeNames.length}): ${r.nodeNames.slice(0, 25).join(', ')}${r.nodeNames.length > 25 ? ` … (+${r.nodeNames.length - 25})` : ''}

`
}

md += `## Greninja

No existe modelo en el repositorio. Comportamiento preparado en \`src/behaviors/useGreninjaBehavior.ts\` pero sin render en producción.

## Blender

\`blender --version\` no está disponible en este entorno. Las animaciones se implementan de forma procedural en Three.js. Clips pendientes de crear en Blender cuando esté disponible: ver \`src/data/pokemonCapabilities.ts\` (notes).
`

writeFileSync(OUT, md)
writeFileSync(
  'scripts/.audit-results.json',
  JSON.stringify(results, null, 2),
)
console.log(`✅ ${OUT} generado (${results.length} modelos)`)
