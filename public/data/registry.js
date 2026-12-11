import { FLORA_SPECIES } from './flora.js';
import { NPCS } from './npcs.js';
import { TASKS } from './tasks.js';

const VALID_FLORA_CATEGORIES = new Set(['tree', 'bush', 'canopyLeaf', 'flower', 'mushroom', 'grass']);
const VALID_TASK_TYPES = new Set(['collect', 'deliver', 'explore', 'challenge']);
const VALID_TASK_SCOPES = new Set(['solo', 'group']);

/**
 * Registro central extensível para espécies de flora, NPCs e tasks.
 */
export class ContentRegistry {
  constructor({ flora = FLORA_SPECIES, npcs = NPCS, tasks = TASKS } = {}) {
    this.flora = new Map();
    this.npcs = new Map();
    this.tasks = new Map();

    for (const species of flora) this.registerFlora(species);
    for (const npc of npcs) this.registerNpc(npc);
    for (const task of tasks) this.registerTask(task);
  }

  registerFlora(species) {
    if (!species || typeof species !== 'object') {
      throw new TypeError('Espécie de flora deve ser um objeto válido.');
    }
    if (typeof species.id !== 'string' || !species.id.trim()) {
      throw new Error('Espécie de flora precisa de um "id" textual não vazio.');
    }
    if (!VALID_FLORA_CATEGORIES.has(species.category)) {
      throw new Error(`Categoria de flora inválida: "${species.category}".`);
    }
    if (this.flora.has(species.id)) {
      throw new Error(`Espécie de flora duplicada: "${species.id}".`);
    }
    const normalized = Object.freeze({ modelUrl: null, swayStrength: 0.1, ...species });
    this.flora.set(normalized.id, normalized);
    return normalized;
  }

  registerNpc(npc) {
    if (!npc || typeof npc !== 'object') {
      throw new TypeError('NPC deve ser um objeto válido.');
    }
    if (typeof npc.id !== 'string' || !npc.id.trim()) {
      throw new Error('NPC precisa de um "id" textual não vazio.');
    }
    if (typeof npc.name !== 'string' || !npc.name.trim()) {
      throw new Error(`NPC "${npc.id}" precisa de um "name".`);
    }
    if (
      !npc.position ||
      !Number.isFinite(npc.position.x) ||
      !Number.isFinite(npc.position.z)
    ) {
      throw new Error(`NPC "${npc.id}" precisa de position { x, z } numérica.`);
    }
    if (this.npcs.has(npc.id)) {
      throw new Error(`NPC duplicado: "${npc.id}".`);
    }
    const normalized = Object.freeze({
      radius: 1.5,
      behavior: 'idle',
      modelUrl: null,
      dialogue: { greeting: 'Olá, pequeno explorador!' },
      ...npc
    });
    this.npcs.set(normalized.id, normalized);
    return normalized;
  }

  registerTask(task) {
    if (!task || typeof task !== 'object') {
      throw new TypeError('Task deve ser um objeto válido.');
    }
    if (typeof task.id !== 'string' || !task.id.trim()) {
      throw new Error('Task precisa de um "id" textual não vazio.');
    }
    if (!VALID_TASK_TYPES.has(task.type)) {
      throw new Error(`Tipo de task inválido: "${task.type}".`);
    }
    const scope = task.scope || 'solo';
    if (!VALID_TASK_SCOPES.has(scope)) {
      throw new Error(`Escopo de task inválido: "${scope}".`);
    }
    if (this.tasks.has(task.id)) {
      throw new Error(`Task duplicada: "${task.id}".`);
    }
    if (task.type === 'explore') {
      if (!Array.isArray(task.targetRegions) || task.targetRegions.length === 0) {
        throw new Error(`Task de exploração "${task.id}" exige targetRegions não vazio.`);
      }
    } else if (!Number.isInteger(task.targetCount) || task.targetCount <= 0) {
      throw new Error(`Task "${task.id}" exige targetCount inteiro positivo.`);
    }
    if (task.type === 'deliver' && !task.targetNpcId) {
      throw new Error(`Task de entrega "${task.id}" exige targetNpcId.`);
    }

    const normalized = Object.freeze({ rewardPoints: 50, ...task, scope });
    this.tasks.set(normalized.id, normalized);
    return normalized;
  }

  getFlora(id) {
    return this.flora.get(id) || null;
  }

  getNpc(id) {
    return this.npcs.get(id) || null;
  }

  getTask(id) {
    return this.tasks.get(id) || null;
  }

  listFlora() {
    return Array.from(this.flora.values());
  }

  listNpcs() {
    return Array.from(this.npcs.values());
  }

  listTasks() {
    return Array.from(this.tasks.values());
  }
}

export const defaultRegistry = new ContentRegistry();
