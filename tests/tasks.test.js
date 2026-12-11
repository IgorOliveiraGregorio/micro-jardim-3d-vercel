import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ContentRegistry } from '../public/data/registry.js';
import { TaskManager } from '../TaskManager.js';
import { WORLD_REGIONS } from '../public/data/world.js';

describe('Sistema de progresso de tasks (solo e grupo)', () => {
  it('conclui task solo de coleta ao atingir quantidade alvo', () => {
    const tm = new TaskManager(new ContentRegistry());
    tm.initPlayer('p1');

    tm.recordCollect('p1', 'polen-dourado');
    tm.recordCollect('p1', 'polen-dourado');
    const finalUpdates = tm.recordCollect('p1', 'polen-dourado');

    const completed = finalUpdates.find((u) => u.taskId === 'task-polen-dalia');
    assert.ok(completed);
    assert.equal(completed.completed, true);

    const snap = tm.getPlayerTasksSnapshot('p1').find((t) => t.id === 'task-polen-dalia');
    assert.equal(snap.progress, 3);
    assert.equal(snap.completed, true);
  });

  it('exige entrega ao NPC para concluir task do tipo deliver', () => {
    const tm = new TaskManager(new ContentRegistry());
    tm.initPlayer('p1');

    tm.recordCollect('p1', 'semente-doce');
    tm.recordCollect('p1', 'semente-doce');

    let snap = tm.getPlayerTasksSnapshot('p1').find((t) => t.id === 'task-entrega-tito');
    assert.equal(snap.completed, false);
    assert.equal(snap.collectedForDelivery, 2);

    const delivery = tm.recordNpcInteraction('p1', 'npc-tito');
    assert.equal(delivery.length, 1);
    assert.equal(delivery[0].completed, true);

    snap = tm.getPlayerTasksSnapshot('p1').find((t) => t.id === 'task-entrega-tito');
    assert.equal(snap.completed, true);
    assert.equal(tm.getInventory('p1')['semente-doce'], 0);
  });

  it('progride task de exploração ao visitar todas as regiões alvo', () => {
    const tm = new TaskManager(new ContentRegistry());
    tm.initPlayer('p1');

    const targets = ['bosque-grama', 'montanha-quartzo', 'vale-cogumelos', 'jardim-girassois'];
    for (const regionId of targets) {
      const region = WORLD_REGIONS.find((r) => r.id === regionId);
      tm.recordPosition('p1', region.x, region.z);
    }

    const snap = tm.getPlayerTasksSnapshot('p1').find((t) => t.id === 'task-explorar-jardim');
    assert.equal(snap.progress, 4);
    assert.equal(snap.completed, true);
  });

  it('compartilha progresso de task em grupo entre múltiplos jogadores', () => {
    const tm = new TaskManager(new ContentRegistry());
    tm.initPlayer('p1');
    tm.initPlayer('p2');

    tm.recordCollect('p1', 'esporo-luminoso');
    tm.recordCollect('p2', 'esporo-luminoso');
    const last = tm.recordCollect('p1', 'esporo-luminoso');

    const groupDone = last.find((u) => u.taskId === 'task-desafio-esporos');
    assert.equal(groupDone.completed, true);
    assert.equal(groupDone.scope, 'group');

    const snapP2 = tm.getPlayerTasksSnapshot('p2').find((t) => t.id === 'task-desafio-esporos');
    assert.equal(snapP2.completed, true);
    assert.equal(snapP2.progress, 3);
  });
});
