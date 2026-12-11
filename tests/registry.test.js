import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ContentRegistry } from '../public/data/registry.js';

describe('Registro extensível de espécies, NPCs e tasks', () => {
  it('registra nova espécie de flora e rejeita duplicidade ou categoria inválida', () => {
    const reg = new ContentRegistry({ flora: [], npcs: [], tasks: [] });
    const orquidea = reg.registerFlora({
      id: 'orquidea-azul',
      name: 'Orquídea Azul',
      category: 'flower',
      petalColor: 0x3b82f6
    });

    assert.equal(reg.getFlora('orquidea-azul').id, orquidea.id);
    assert.throws(() => reg.registerFlora({ id: 'orquidea-azul', category: 'flower' }), /duplicada/i);
    assert.throws(() => reg.registerFlora({ id: 'cacto', category: 'invalida' }), /inválida/i);
  });

  it('registra novo NPC com validação de posição e rejeita duplicidade', () => {
    const reg = new ContentRegistry({ flora: [], npcs: [], tasks: [] });
    const npc = reg.registerNpc({
      id: 'npc-grilo',
      name: 'Gael, o Grilo Músico',
      archetype: 'beetle',
      position: { x: 10, z: -5 }
    });

    assert.equal(reg.getNpc('npc-grilo').name, npc.name);
    assert.throws(
      () => reg.registerNpc({ id: 'npc-invalido', name: 'Sem Pos', position: { x: 'a', z: 0 } }),
      /numérica/i
    );
    assert.throws(
      () => reg.registerNpc({ id: 'npc-grilo', name: 'Duplicado', position: { x: 0, z: 0 } }),
      /duplicado/i
    );
  });

  it('registra nova task e valida requisitos por tipo', () => {
    const reg = new ContentRegistry({ flora: [], npcs: [], tasks: [] });
    reg.registerTask({
      id: 'task-custom',
      title: 'Coleta Especial',
      type: 'collect',
      scope: 'group',
      itemType: 'petala-rara',
      targetCount: 5
    });

    assert.equal(reg.getTask('task-custom').scope, 'group');
    assert.throws(
      () => reg.registerTask({ id: 'bad-deliver', type: 'deliver', targetCount: 1 }),
      /targetNpcId/i
    );
    assert.throws(
      () => reg.registerTask({ id: 'bad-explore', type: 'explore', targetRegions: [] }),
      /targetRegions/i
    );
  });
});
