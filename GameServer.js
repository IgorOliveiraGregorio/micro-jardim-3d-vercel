import { SERVER_CONFIG } from './config.js';
import {
  WORLD_CONFIG,
  WORLD_COLLECTIBLES,
  getTerrainHeight
} from './public/data/world.js';
import { ContentRegistry } from './public/data/registry.js';
import { TaskManager } from './TaskManager.js';
import {
  validateJoinPayload,
  validatePlayerMovement,
  validateIdPayload
} from './validation.js';

export class GameServer {
  constructor(io, { registry = new ContentRegistry() } = {}) {
    this.io = io;
    this.registry = registry;
    this.rooms = new Map();
    this.socketToRoom = new Map();
    this.rateTracker = new Map();
    this._tickInterval = null;
    this._respawnTimers = new Set();

    this._setupSocketHandlers();
  }

  _getOrCreateRoom(roomId) {
    if (!this.rooms.has(roomId)) {
      const collectibles = new Map();
      for (const item of WORLD_COLLECTIBLES) {
        collectibles.set(item.id, {
          ...item,
          y: getTerrainHeight(item.x, item.z) + 0.55,
          available: true
        });
      }
      this.rooms.set(roomId, {
        id: roomId,
        players: new Map(),
        collectibles,
        taskManager: new TaskManager(this.registry)
      });
    }
    return this.rooms.get(roomId);
  }

  _checkRateLimit(socket) {
    const now = Date.now();
    let entry = this.rateTracker.get(socket.id);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + 1000 };
      this.rateTracker.set(socket.id, entry);
    }
    entry.count += 1;
    if (entry.count > SERVER_CONFIG.maxRateLimitEventsPerSec) {
      this._emitError(socket, 'RATE_LIMIT', 'Muitas mensagens em sequência. Aguarde um instante.');
      return false;
    }
    return true;
  }

  _emitError(socket, code, message) {
    socket.emit('server:error', { code, message, timestamp: Date.now() });
  }

  _setupSocketHandlers() {
    this.io.on('connection', (socket) => {
      socket.on('error', (err) => {
        console.error(`[Socket Error] ${socket.id}:`, err?.message || err);
      });

      socket.on('player:join', (payload, ack) => {
        if (!this._checkRateLimit(socket)) return;
        const result = validateJoinPayload(payload);
        if (!result.ok) {
          this._emitError(socket, 'INVALID_JOIN', result.error);
          if (typeof ack === 'function') ack({ ok: false, error: result.error });
          return;
        }

        const { name, characterId, roomId } = result.value;

        if (this.socketToRoom.has(socket.id)) {
          this._handleLeave(socket);
        }

        const room = this._getOrCreateRoom(roomId);
        const spawnAngle = Math.random() * Math.PI * 2;
        const spawnOffset = 1.5 + Math.random() * 2.5;
        const spawnX = WORLD_CONFIG.spawnPoint.x + Math.cos(spawnAngle) * spawnOffset;
        const spawnZ = WORLD_CONFIG.spawnPoint.z + Math.sin(spawnAngle) * spawnOffset;
        const spawnY = getTerrainHeight(spawnX, spawnZ);

        const player = {
          id: socket.id,
          name,
          characterId,
          roomId,
          x: spawnX,
          y: spawnY,
          z: spawnZ,
          rotY: 0,
          anim: 'idle',
          score: 0,
          lastMoveAt: Date.now()
        };

        room.players.set(socket.id, player);
        room.taskManager.initPlayer(socket.id);
        this.socketToRoom.set(socket.id, roomId);
        socket.join(roomId);

        const initPacket = {
          selfId: socket.id,
          roomId,
          players: Array.from(room.players.values()),
          collectibles: Array.from(room.collectibles.values()),
          tasks: room.taskManager.getPlayerTasksSnapshot(socket.id),
          inventory: room.taskManager.getInventory(socket.id),
          serverTime: Date.now()
        };

        socket.emit('world:init', initPacket);
        socket.to(roomId).emit('player:joined', player);

        if (typeof ack === 'function') {
          ack({ ok: true, selfId: socket.id, roomId });
        }
      });

      socket.on('player:move', (payload) => {
        if (!this._checkRateLimit(socket)) return;
        const ctx = this._getPlayerContext(socket);
        if (!ctx) {
          this._emitError(socket, 'NOT_JOINED', 'Entre no jardim antes de se movimentar.');
          return;
        }

        const { room, player } = ctx;
        const now = Date.now();
        const check = validatePlayerMovement(player, payload, now);

        if (!check.ok) {
          this._emitError(socket, 'INVALID_MOVE', check.error);
          socket.emit('player:correction', {
            x: player.x,
            y: player.y,
            z: player.z,
            rotY: player.rotY,
            reason: check.reason
          });
          return;
        }

        player.x = check.position.x;
        player.y = check.position.y;
        player.z = check.position.z;
        player.rotY = check.position.rotY;
        player.anim = check.position.anim;
        player.lastMoveAt = now;

        const exploreUpdates = room.taskManager.recordPosition(player.id, player.x, player.z);
        if (exploreUpdates.length > 0) {
          this._notifyTaskUpdates(room, socket, player, exploreUpdates);
        }
      });

      socket.on('world:collect', (payload, ack) => {
        if (!this._checkRateLimit(socket)) return;
        const ctx = this._getPlayerContext(socket);
        if (!ctx) {
          this._emitError(socket, 'NOT_JOINED', 'Entre no jardim antes de coletar itens.');
          if (typeof ack === 'function') ack({ ok: false, error: 'NOT_JOINED' });
          return;
        }

        const idCheck = validateIdPayload(payload, 'itemId');
        if (!idCheck.ok) {
          this._emitError(socket, 'INVALID_COLLECT', idCheck.error);
          if (typeof ack === 'function') ack({ ok: false, error: idCheck.error });
          return;
        }

        const { room, player } = ctx;
        const item = room.collectibles.get(idCheck.value);
        if (!item || !item.available) {
          const msg = 'Item indisponível ou já coletado.';
          this._emitError(socket, 'ITEM_UNAVAILABLE', msg);
          if (typeof ack === 'function') ack({ ok: false, error: msg });
          return;
        }

        const distance = Math.hypot(player.x - item.x, player.z - item.z);
        if (distance > WORLD_CONFIG.interactRadius) {
          const msg = 'Você está longe demais para coletar este item.';
          this._emitError(socket, 'OUT_OF_RANGE', msg);
          if (typeof ack === 'function') ack({ ok: false, error: msg });
          return;
        }

        item.available = false;
        this.io.to(room.id).emit('world:itemCollected', {
          itemId: item.id,
          byPlayerId: player.id,
          byPlayerName: player.name
        });

        const updates = room.taskManager.recordCollect(player.id, item.type);
        this._notifyTaskUpdates(room, socket, player, updates);

        socket.emit('player:inventory', room.taskManager.getInventory(player.id));

        const timer = setTimeout(() => {
          this._respawnTimers.delete(timer);
          if (room.collectibles.has(item.id)) {
            item.available = true;
            this.io.to(room.id).emit('world:itemRespawned', { itemId: item.id });
          }
        }, WORLD_CONFIG.collectRespawnMs);
        timer.unref?.();
        this._respawnTimers.add(timer);

        if (typeof ack === 'function') ack({ ok: true, itemId: item.id });
      });

      socket.on('npc:interact', (payload, ack) => {
        if (!this._checkRateLimit(socket)) return;
        const ctx = this._getPlayerContext(socket);
        if (!ctx) {
          this._emitError(socket, 'NOT_JOINED', 'Entre no jardim antes de interagir com NPCs.');
          if (typeof ack === 'function') ack({ ok: false, error: 'NOT_JOINED' });
          return;
        }

        const idCheck = validateIdPayload(payload, 'npcId');
        if (!idCheck.ok) {
          this._emitError(socket, 'INVALID_NPC', idCheck.error);
          if (typeof ack === 'function') ack({ ok: false, error: idCheck.error });
          return;
        }

        const { room, player } = ctx;
        const npc = this.registry.getNpc(idCheck.value);
        if (!npc) {
          const msg = 'NPC não encontrado.';
          this._emitError(socket, 'NPC_NOT_FOUND', msg);
          if (typeof ack === 'function') ack({ ok: false, error: msg });
          return;
        }

        const distance = Math.hypot(player.x - npc.position.x, player.z - npc.position.z);
        if (distance > WORLD_CONFIG.interactRadius + npc.radius) {
          const msg = 'Aproxime-se mais para conversar com este habitante do jardim.';
          this._emitError(socket, 'OUT_OF_RANGE', msg);
          if (typeof ack === 'function') ack({ ok: false, error: msg });
          return;
        }

        const updates = room.taskManager.recordNpcInteraction(player.id, npc.id);
        if (updates.length > 0) {
          this._notifyTaskUpdates(room, socket, player, updates);
          socket.emit('player:inventory', room.taskManager.getInventory(player.id));
        }

        const relatedTask = npc.relatedTaskId
          ? room.taskManager.getPlayerTasksSnapshot(player.id).find((t) => t.id === npc.relatedTaskId)
          : null;

        let line = npc.dialogue.greeting;
        if (relatedTask?.completed && npc.dialogue.thanks) {
          line = npc.dialogue.thanks;
        } else if (npc.dialogue.questHint) {
          line = `${npc.dialogue.greeting} ${npc.dialogue.questHint}`;
        }

        const response = {
          npcId: npc.id,
          npcName: npc.name,
          text: line,
          deliveredUpdates: updates
        };
        socket.emit('npc:dialogue', response);
        if (typeof ack === 'function') ack({ ok: true, ...response });
      });

      socket.on('disconnect', () => {
        this._handleLeave(socket);
        this.rateTracker.delete(socket.id);
      });
    });
  }

  _notifyTaskUpdates(room, socket, player, updates) {
    let hasGroupUpdate = false;
    for (const u of updates) {
      if (u.scope === 'group') hasGroupUpdate = true;
      if (u.completed) {
        const taskDef = this.registry.getTask(u.taskId);
        const pts = taskDef?.rewardPoints || 0;
        if (u.scope === 'group') {
          for (const p of room.players.values()) p.score += pts;
          this.io.to(room.id).emit('task:completed', {
            taskId: u.taskId,
            title: taskDef?.title || u.taskId,
            scope: 'group',
            byPlayerName: player.name,
            rewardPoints: pts
          });
        } else {
          player.score += pts;
          socket.emit('task:completed', {
            taskId: u.taskId,
            title: taskDef?.title || u.taskId,
            scope: 'solo',
            byPlayerName: player.name,
            rewardPoints: pts
          });
        }
      }
    }

    if (hasGroupUpdate) {
      for (const [pid] of room.players) {
        this.io.to(pid).emit('tasks:update', room.taskManager.getPlayerTasksSnapshot(pid));
      }
    } else {
      socket.emit('tasks:update', room.taskManager.getPlayerTasksSnapshot(player.id));
    }
  }

  _getPlayerContext(socket) {
    const roomId = this.socketToRoom.get(socket.id);
    if (!roomId) return null;
    const room = this.rooms.get(roomId);
    if (!room) return null;
    const player = room.players.get(socket.id);
    if (!player) return null;
    return { room, player };
  }

  _handleLeave(socket) {
    const roomId = this.socketToRoom.get(socket.id);
    if (!roomId) return;

    const room = this.rooms.get(roomId);
    if (room) {
      room.players.delete(socket.id);
      room.taskManager.removePlayer(socket.id);
      socket.to(roomId).emit('player:left', { id: socket.id });
      if (room.players.size === 0) {
        this.rooms.delete(roomId);
      }
    }

    socket.leave(roomId);
    this.socketToRoom.delete(socket.id);
  }

  start() {
    if (this._tickInterval) return;
    const intervalMs = Math.round(1000 / SERVER_CONFIG.tickRateHz);
    this._tickInterval = setInterval(() => {
      const serverTime = Date.now();
      for (const room of this.rooms.values()) {
        if (room.players.size === 0) continue;
        const snapshot = Array.from(room.players.values()).map((p) => ({
          id: p.id,
          name: p.name,
          characterId: p.characterId,
          x: p.x,
          y: p.y,
          z: p.z,
          rotY: p.rotY,
          anim: p.anim,
          score: p.score
        }));
        this.io.to(room.id).emit('world:snapshot', { serverTime, players: snapshot });
      }
    }, intervalMs);
    this._tickInterval.unref?.();
  }

  stop() {
    if (this._tickInterval) {
      clearInterval(this._tickInterval);
      this._tickInterval = null;
    }
    for (const timer of this._respawnTimers) {
      clearTimeout(timer);
    }
    this._respawnTimers.clear();
  }
}
