export type ModelLicense = {
  pokemon: string
  author: string
  license: string
  source: string
  sourceUrl: string
  modified: boolean
  modifications: string
}

export const MODEL_LICENSES: ModelLicense[] = [
  {
    pokemon: 'Squirtle',
    author: 'nguyenlouis32',
    license: 'CC-BY-4.0',
    source: 'Sketchfab',
    sourceUrl: 'https://sketchfab.com/3d-models/squirtle-df11cb9c684e4a5fad6eec86d590774d',
    modified: true,
    modifications: 'Conversión, reducción y optimización para WebGL',
  },
  {
    pokemon: 'Psyduck',
    author: 'PENDIENTE_DE_COMPLETAR_MANUALMENTE',
    license: 'PENDIENTE_DE_COMPLETAR_MANUALMENTE',
    source: 'Sketchfab',
    sourceUrl: 'PENDIENTE_DE_COMPLETAR_MANUALMENTE',
    modified: true,
    modifications: 'Conversión, reducción y optimización para WebGL',
  },
  {
    pokemon: 'Gyarados',
    author: 'PENDIENTE_DE_COMPLETAR_MANUALMENTE',
    license: 'PENDIENTE_DE_COMPLETAR_MANUALMENTE',
    source: 'Sketchfab',
    sourceUrl: 'PENDIENTE_DE_COMPLETAR_MANUALMENTE',
    modified: true,
    modifications: 'Conversión, reducción y optimización para WebGL',
  },
]

export const LEGAL_NOTICE =
  'Proyecto escolar no oficial, sin fines comerciales. Pokémon y sus personajes pertenecen a sus respectivos propietarios. Los modelos 3D pertenecen a sus respectivos autores y se utilizan conforme a las atribuciones indicadas.'
