import { WORLD_REGIONS } from './public/data/world.js';

export class TaskManager {
  constructor(registry) {
    this.registry = registry;
    this.soloProgress = new Map();
    this.groupProgress = new Map();
    this.inventories = new Map();

    this._initGroupTasks();
  }

  _initGroupTasks() {
    for (const task of this.registry.listTasks()) {
      if (task.scope === 'group' && !this.groupProgress.has(task.id)) {
        this.groupProgress.set(task.id, this._createInitialState(task));
      }
    }
  }

  _createInitialState(task) {
    return {
      taskId: task.id,
      progress: 0,
      target: task.type === 'explore' ? task.targetRegions.length : task.targetCount,
      visitedRegions: [],
      collectedForDelivery: 0,
      completed: false,
      completedAt: null,
      contributors: []
    };
  }

  initPlayer(playerId) {
    this._initGroupTasks();
    if (!this.soloProgress.has(playerId)) {
      const map = new Map();
      for (const task of this.registry.listTasks()) {
        if (task.scope === 'solo') {
          map.set(task.id, this._createInitialState(task));
        }
      }
      this.soloProgress.set(playerId, map);
    }
    if (!this.inventories.has(playerId)) {
      this.inventories.set(playerId, new Map());
    }
  }

  removePlayer(playerId) {
    this.soloProgress.delete(playerId);
    this.inventories.delete(playerId);
  }

  getInventory(playerId) {
    const inv = this.inventories.get(playerId);
    return inv ? Object.fromEntries(inv.entries()) : {};
  }

  getPlayerTasksSnapshot(playerId) {
    this.initPlayer(playerId);
    const soloMap = this.soloProgress.get(playerId);
    const result = [];

    for (const task of this.registry.listTasks()) {
      let state;
      if (task.scope === 'group') {
        if (!this.groupProgress.has(task.id)) {
          this.groupProgress.set(task.id, this._createInitialState(task));
        }
        state = this.groupProgress.get(task.id);
      } else {
        if (!soloMap.has(task.id)) {
          soloMap.set(task.id, this._createInitialState(task));
        }
        state = soloMap.get(task.id);
      }

      result.push({
        id: task.id,
        title: task.title,
        description: task.description,
        type: task.type,
        scope: task.scope,
        rewardPoints: task.rewardPoints,
        progress: state.progress,
        target: state.target,
        collectedForDelivery: state.collectedForDelivery,
        visitedRegions: [...state.visitedRegions],
        completed: state.completed
      });
    }
    return result;
  }

  recordCollect(playerId, itemType) {
    this.initPlayer(playerId);
    const inv = this.inventories.get(playerId);
    inv.set(itemType, (inv.get(itemType) || 0) + 1);

    const updates = [];
    const soloMap = this.soloProgress.get(playerId);

    for (const task of this.registry.listTasks()) {
      if (task.itemType !== itemType) continue;
      if (task.type !== 'collect' && task.type !== 'challenge' && task.type !== 'deliver') continue;

      const state =
        task.scope === 'group'
          ? this.groupProgress.get(task.id)
          : soloMap.get(task.id);

      if (!state || state.completed) continue;

      if (task.type === 'deliver') {
        if (state.collectedForDelivery < state.target) {
          state.collectedForDelivery += 1;
          updates.push({
            taskId: task.id,
            scope: task.scope,
            completed: false,
            readyToDeliver: state.collectedForDelivery >= state.target,
            state: { ...state }
          });
        }
      } else {
        state.progress = Math.min(state.target, state.progress + 1);
        if (!state.contributors.includes(playerId)) {
          state.contributors.push(playerId);
        }
        if (state.progress >= state.target) {
          state.completed = true;
          state.completedAt = Date.now();
        }
        updates.push({
          taskId: task.id,
          scope: task.scope,
          completed: state.completed,
          state: { ...state }
        });
      }
    }

    return updates;
  }

  recordNpcInteraction(playerId, npcId) {
    this.initPlayer(playerId);
    const inv = this.inventories.get(playerId);
    const soloMap = this.soloProgress.get(playerId);
    const updates = [];

    for (const task of this.registry.listTasks()) {
      if (task.type !== 'deliver' || task.targetNpcId !== npcId) continue;

      const state =
        task.scope === 'group'
          ? this.groupProgress.get(task.id)
          : soloMap.get(task.id);

      if (!state || state.completed) continue;

      const owned = inv.get(task.itemType) || 0;
      const needed = state.target - state.progress;
      if (owned <= 0 || needed <= 0) continue;

      const delivered = Math.min(owned, needed);
      inv.set(task.itemType, owned - delivered);
      state.progress += delivered;

      if (state.progress >= state.target) {
        state.completed = true;
        state.completedAt = Date.now();
      }

      updates.push({
        taskId: task.id,
        scope: task.scope,
        delivered,
        completed: state.completed,
        state: { ...state }
      });
    }

    return updates;
  }

  recordPosition(playerId, x, z) {
    this.initPlayer(playerId);
    const soloMap = this.soloProgress.get(playerId);
    const updates = [];

    const activeRegions = WORLD_REGIONS.filter(
      (r) => Math.hypot(x - r.x, z - r.z) <= r.radius
    );
    if (activeRegions.length === 0) return updates;

    for (const task of this.registry.listTasks()) {
      if (task.type !== 'explore') continue;

      const state =
        task.scope === 'group'
          ? this.groupProgress.get(task.id)
          : soloMap.get(task.id);

      if (!state || state.completed) continue;

      let changed = false;
      for (const region of activeRegions) {
        if (
          task.targetRegions.includes(region.id) &&
          !state.visitedRegions.includes(region.id)
        ) {
          state.visitedRegions.push(region.id);
          state.progress = state.visitedRegions.length;
          changed = true;
        }
      }

      if (changed) {
        if (state.progress >= state.target) {
          state.completed = true;
          state.completedAt = Date.now();
        }
        updates.push({
          taskId: task.id,
          scope: task.scope,
          completed: state.completed,
          state: { ...state }
        });
      }
    }

    return updates;
  }
}
