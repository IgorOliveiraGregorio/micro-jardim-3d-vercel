import { io } from 'https://cdn.socket.io/4.8.1/socket.io.esm.min.js';

export class NetworkClient {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.socket = null;
    this.connected = false;
    this.lastJoinPayload = null;
  }

  connect() {
    if (this.socket) return;

    this.socket = io({
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      timeout: 8000
    });

    this.socket.on('connect', () => {
      this.connected = true;
      this.handlers.onConnectionChange?.('connected');
      if (this.lastJoinPayload) {
        this.socket.emit('player:join', this.lastJoinPayload);
      }
    });

    this.socket.on('disconnect', (reason) => {
      this.connected = false;
      this.handlers.onConnectionChange?.('disconnected', reason);
    });

    this.socket.on('connect_error', (err) => {
      this.connected = false;
      this.handlers.onConnectionChange?.('error', err.message);
    });

    this.socket.on('world:init', (data) => this.handlers.onWorldInit?.(data));
    this.socket.on('world:snapshot', (data) => this.handlers.onWorldSnapshot?.(data));
    this.socket.on('player:joined', (p) => this.handlers.onPlayerJoined?.(p));
    this.socket.on('player:left', (p) => this.handlers.onPlayerLeft?.(p));
    this.socket.on('player:correction', (c) => this.handlers.onPlayerCorrection?.(c));
    this.socket.on('world:itemCollected', (e) => this.handlers.onItemCollected?.(e));
    this.socket.on('world:itemRespawned', (e) => this.handlers.onItemRespawned?.(e));
    this.socket.on('tasks:update', (tasks) => this.handlers.onTasksUpdate?.(tasks));
    this.socket.on('task:completed', (e) => this.handlers.onTaskCompleted?.(e));
    this.socket.on('npc:dialogue', (d) => this.handlers.onNpcDialogue?.(d));
    this.socket.on('server:error', (err) => this.handlers.onServerError?.(err));
  }

  join({ name, characterId }) {
    return new Promise((resolve) => {
      if (!this.socket || !this.connected) {
        resolve({ ok: false, error: 'Sem conexão com o servidor.' });
        return;
      }
      this.socket.timeout(5000).emit('player:join', { name, characterId }, (err, resp) => {
        if (err) {
          resolve({ ok: false, error: 'Tempo esgotado ao entrar no servidor.' });
        } else {
          if (resp?.ok) {
            this.lastJoinPayload = { name, characterId };
          }
          resolve(resp || { ok: false, error: 'Resposta inválida.' });
        }
      });
    });
  }

  sendMove(moveState) {
    if (this.connected) {
      this.socket.emit('player:move', moveState);
    }
  }

  collectItem(itemId) {
    if (this.connected) {
      this.socket.emit('world:collect', { itemId });
    }
  }

  interactNpc(npcId) {
    if (this.connected) {
      this.socket.emit('npc:interact', { npcId });
    }
  }
}
