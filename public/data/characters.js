/**
 * Definição dos personagens jogáveis.
 *
 * O arquivo client/assets/models/characters.glb contém 3 rigs completos
 * (Armature.001 à esquerda, Armature no centro e Armature.002 à direita),
 * cada um com clipes Idle, Jump e Run.
 * Caso o arquivo GLB seja removido, o ModelFactory utiliza automaticamente
 * avatares procedurais de fallback em primitivas Three.js.
 */
export const CHARACTER_PACK_URL = '/assets/models/characters.glb';

export const CHARACTERS = Object.freeze([
  {
    id: 'scout-emerald',
    name: 'Zuzu Esmeralda',
    title: 'Explorador das Folhas',
    description: 'Ágil entre os caules gigantes e atento às trilhas de orvalho.',
    modelUrl: CHARACTER_PACK_URL,
    glbArmatureName: 'Armature.001',
    glbSlotIndex: 0,
    glbOffsetX: -4,
    targetHeight: 1.05,
    accentColor: '#34d399',
    fallbackColors: {
      body: 0x2e8b57,
      head: 0x6ee7b7,
      visor: 0xfef08a,
      limbs: 0x14532d
    }
  },
  {
    id: 'scout-amber',
    name: 'Milo Âmbar',
    title: 'Coletor de Pólen',
    description: 'Especialista em escalar raízes antigas e localizar néctar raro.',
    modelUrl: CHARACTER_PACK_URL,
    glbArmatureName: 'Armature',
    glbSlotIndex: 1,
    glbOffsetX: 0,
    targetHeight: 1.05,
    accentColor: '#f59e0b',
    fallbackColors: {
      body: 0xd97706,
      head: 0xfcd34d,
      visor: 0xe0f2fe,
      limbs: 0x78350f
    }
  },
  {
    id: 'scout-sapphire',
    name: 'Nori Safira',
    title: 'Cartógrafo do Musgo',
    description: 'Navega pelos cogumelos luminosos e guia expedições em grupo.',
    modelUrl: CHARACTER_PACK_URL,
    glbArmatureName: 'Armature.002',
    glbSlotIndex: 2,
    glbOffsetX: 4,
    targetHeight: 1.05,
    accentColor: '#38bdf8',
    fallbackColors: {
      body: 0x0284c7,
      head: 0x7dd3fc,
      visor: 0xfde047,
      limbs: 0x0c4a6e
    }
  }
]);

export const DEFAULT_CHARACTER_ID = CHARACTERS[0].id;

export function getCharacterById(id) {
  return CHARACTERS.find((c) => c.id === id) || null;
}
