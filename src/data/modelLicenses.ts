export type ModelLicense = {
  id: string
  name: string
  author: string
  source: string
  license: string
  sourceUrl: string
  modified: boolean
  modifications: string[]
}

export const ENVIRONMENT_LICENSES: ModelLicense[] = [
  {
    id: 'atomic-wreck',
    name: 'Crashed Ship',
    author: 'Atomic Realm',
    source: 'Ocean Assets – Starter Pack (itch.io)',
    license: 'Custom license: free for commercial/non-commercial use, attribution required, no redistribution/resale',
    sourceUrl: 'https://atomicrealm.itch.io/ocean-assets-starter-pack',
    modified: true,
    modifications: ['Conversión de GLTF a GLB', 'Compresión de texturas WebP', 'Optimización para WebGL', 'Ajuste de escala y orientación'],
  },
  {
    id: 'atomic-plant',
    name: 'Long Plant',
    author: 'Atomic Realm',
    source: 'Ocean Assets – Starter Pack (itch.io)',
    license: 'Custom license: free for commercial/non-commercial use, attribution required, no redistribution/resale',
    sourceUrl: 'https://atomicrealm.itch.io/ocean-assets-starter-pack',
    modified: true,
    modifications: ['Conversión de GLTF a GLB', 'Compresión de texturas WebP', 'Optimización para WebGL', 'Ajuste de escala y orientación'],
  },
  {
    id: 'atomic-anemone',
    name: 'Anemone',
    author: 'Atomic Realm',
    source: 'Ocean Assets – Starter Pack (itch.io)',
    license: 'Custom license: free for commercial/non-commercial use, attribution required, no redistribution/resale',
    sourceUrl: 'https://atomicrealm.itch.io/ocean-assets-starter-pack',
    modified: true,
    modifications: ['Conversión de GLTF a GLB', 'Compresión de texturas WebP', 'Optimización para WebGL', 'Ajuste de escala y orientación'],
  },
  {
    id: 'atomic-coral',
    name: 'Small Coral',
    author: 'Atomic Realm',
    source: 'Ocean Assets – Starter Pack (itch.io)',
    license: 'Custom license: free for commercial/non-commercial use, attribution required, no redistribution/resale',
    sourceUrl: 'https://atomicrealm.itch.io/ocean-assets-starter-pack',
    modified: true,
    modifications: ['Conversión de GLTF a GLB', 'Compresión de texturas WebP', 'Optimización para WebGL', 'Ajuste de escala y orientación'],
  },
  {
    id: 'atomic-pirate-ship',
    name: 'Pirate Ship',
    author: 'Atomic Realm',
    source: 'Ocean Assets – Starter Pack (itch.io)',
    license: 'Custom license: free for commercial/non-commercial use, attribution required, no redistribution/resale',
    sourceUrl: 'https://atomicrealm.itch.io/ocean-assets-starter-pack',
    modified: true,
    modifications: ['Conversión de GLTF a GLB', 'Compresión de texturas WebP', 'Optimización para WebGL', 'Ajuste de escala y orientación'],
  },
  {
    id: 'atomic-chest',
    name: 'Chest',
    author: 'Atomic Realm',
    source: 'Ocean Assets – Starter Pack (itch.io)',
    license: 'Custom license: free for commercial/non-commercial use, attribution required, no redistribution/resale',
    sourceUrl: 'https://atomicrealm.itch.io/ocean-assets-starter-pack',
    modified: true,
    modifications: ['Conversión de GLTF a GLB', 'Compresión de texturas WebP', 'Optimización para WebGL', 'Ajuste de escala y orientación'],
  },
  {
    id: 'minipoly-reef-01',
    name: 'Coral Reef Set',
    author: 'MiniPoly',
    source: 'Poly Pizza',
    license: 'CC0 (Public Domain)',
    sourceUrl: 'https://poly.pizza/m/74GL45Fvdh',
    modified: true,
    modifications: ['Conversión de GLTF a GLB', 'Compresión de texturas WebP', 'Optimización para WebGL', 'Ajuste de escala y orientación'],
  },
  {
    id: 'minipoly-reef-02',
    name: 'Coral Reef Set2',
    author: 'MiniPoly',
    source: 'Poly Pizza',
    license: 'CC-BY',
    sourceUrl: 'https://poly.pizza/m/HdrPoAyuCJ',
    modified: true,
    modifications: ['Conversión de GLTF a GLB', 'Compresión de texturas WebP', 'Optimización para WebGL', 'Ajuste de escala y orientación'],
  },
  {
    id: 'minipoly-reef-03',
    name: 'Coral Reef Set3',
    author: 'MiniPoly',
    source: 'Poly Pizza',
    license: 'CC-BY',
    sourceUrl: 'https://poly.pizza/m/UyswwdHFiL',
    modified: true,
    modifications: ['Conversión de GLTF a GLB', 'Compresión de texturas WebP', 'Optimización para WebGL', 'Ajuste de escala y orientación'],
  },
]

export const POKEMON_LICENSES: ModelLicense[] = [
  {
    id: 'pokemon-squirtle',
    name: 'Squirtle',
    author: 'nguyenlouis32',
    source: 'Sketchfab',
    license: 'CC-BY-4.0',
    sourceUrl: 'https://sketchfab.com/3d-models/squirtle-df11cb9c684e4a5fad6eec86d590774d',
    modified: true,
    modifications: ['Conversión, reducción y optimización para WebGL'],
  },
  {
    id: 'pokemon-psyduck',
    name: 'Psyduck',
    author: 'PENDIENTE_DE_COMPLETAR_MANUALMENTE',
    source: 'Sketchfab',
    license: 'PENDIENTE_DE_COMPLETAR_MANUALMENTE',
    sourceUrl: 'PENDIENTE_DE_COMPLETAR_MANUALMENTE',
    modified: true,
    modifications: ['Conversión, reducción y optimización para WebGL'],
  },
  {
    id: 'pokemon-gyarados',
    name: 'Gyarados by Stam',
    author: 'stam3D',
    source: 'Sketchfab',
    license: 'CC-BY-4.0',
    sourceUrl: 'https://sketchfab.com/3d-models/gyarados-by-stam-cd4aad0cd73d406fb2140903b5f0e0b0',
    modified: true,
    modifications: ['Conversión, reducción y optimización para WebGL'],
  },
  {
    id: 'pokemon-lapras',
    name: 'Lapras',
    author: 'nguyenlouis32',
    source: 'Sketchfab',
    license: 'CC-BY-4.0',
    sourceUrl: 'https://sketchfab.com/3d-models/lapras-0c8aaffdf1cf464c871ebe5fa2f15ce8',
    modified: true,
    modifications: ['Conversión, reducción y optimización para WebGL'],
  },
]

export const MODEL_LICENSES = [...ENVIRONMENT_LICENSES, ...POKEMON_LICENSES]

export const LEGAL_NOTICE =
  'Proyecto escolar no oficial, sin fines comerciales. Pokémon y sus personajes pertenecen a sus respectivos propietarios. Los modelos 3D pertenecen a sus respectivos autores y se utilizan conforme a las atribuciones indicadas.'
