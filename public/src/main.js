import * as THREE from 'three';
import { defaultRegistry } from '/data/registry.js';
import { WORLD_CONFIG, WORLD_REGIONS, getTerrainHeight } from '/data/world.js';
import { ModelFactory } from './ModelFactory.js';
import { FloraBuilder } from './FloraBuilder.js';
import { EnvironmentEffects } from './Environment.js';
import { PlayerEntity } from './PlayerEntity.js';
import { NpcController } from './NpcController.js';
import { NetworkClient } from './NetworkClient.js';
import { UIController } from './UIController.js';

class MicroGardenApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 260);
    this.camera.position.set(0, 7, 16);

    this.modelFactory = new ModelFactory();
    this.environment = new EnvironmentEffects(this.scene);
    this.floraBuilder = new FloraBuilder(this.scene, defaultRegistry);
    this.npcController = new NpcController(this.scene, defaultRegistry, this.modelFactory);

    this.players = new Map();
    this.collectibleMeshes = new Map();
    this.selfId = null;
    this.inGame = false;

    this.keys = new Set();
    this.camYaw = 0;
    this.camPitch = 0.35;
    this.isDraggingCamera = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;
    this.lastNetSend = 0;
    this.nearestTarget = null;

    this.ui = new UIController({
      onJoinSubmit: (payload) => this.network.join(payload)
    });

    this.network = new NetworkClient({
      onConnectionChange: (status, detail) => this.ui.setConnectionStatus(status, detail),
      onWorldInit: (data) => this._handleWorldInit(data),
      onWorldSnapshot: (snap) => this._handleSnapshot(snap),
      onPlayerJoined: (p) => this._spawnOrUpdatePlayer(p, false),
      onPlayerLeft: ({ id }) => this._removePlayer(id),
      onPlayerCorrection: (c) => this._handleCorrection(c),
      onItemCollected: ({ itemId }) => this._setCollectibleVisible(itemId, false),
      onItemRespawned: ({ itemId }) => this._setCollectibleVisible(itemId, true),
      onTasksUpdate: (tasks) => this.ui.renderTasks(tasks),
      onTaskCompleted: (e) => {
        const scopeLabel = e.scope === 'group' ? 'Missão em Grupo' : 'Missão';
        this.ui.showToast(`${scopeLabel} concluída: ${e.title} (+${e.rewardPoints} pts)!`);
      },
      onNpcDialogue: ({ npcName, text }) => this.ui.showDialogue(npcName, text),
      onServerError: ({ message }) => this.ui.showToast(message, true)
    });

    this.clock = new THREE.Clock();
  }

  async init() {
    this.environment.init();
    this.floraBuilder.buildAll();
    await this.npcController.init();

    this._bindInputs();
    this.network.connect();
    this._animate();
  }

  _bindInputs() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('keydown', (e) => {
      if (!this.inGame) return;
      const code = e.code;
      this.keys.add(code);
      if (code === 'KeyE') {
        this._triggerInteraction();
      } else if (code === 'Escape') {
        this.ui.hideDialogue();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.inGame) return;
      this.isDraggingCamera = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    });

    window.addEventListener('mouseup', () => {
      this.isDraggingCamera = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.isDraggingCamera) return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.camYaw -= dx * 0.006;
      this.camPitch = Math.max(0.12, Math.min(1.1, this.camPitch + dy * 0.005));
    });
  }

  _handleWorldInit(data) {
    this.selfId = data.selfId;
    this.inGame = true;

    for (const id of Array.from(this.players.keys())) {
      this._removePlayer(id);
    }

    for (const p of data.players) {
      this._spawnOrUpdatePlayer(p, p.id === this.selfId);
    }

    this._buildCollectibles(data.collectibles);
    this.ui.renderTasks(data.tasks);
    this.ui.updateStats({ playersCount: this.players.size, score: 0 });
  }

  _spawnOrUpdatePlayer(p, isLocal) {
    if (this.players.has(p.id)) {
      this.players.get(p.id).applyNetworkState(p);
      return;
    }
    const entity = new PlayerEntity({
      id: p.id,
      name: p.name,
      characterId: p.characterId,
      isLocal,
      modelFactory: this.modelFactory
    });
    entity.setImmediateTransform(p.x, p.y, p.z, p.rotY);
    this.scene.add(entity.group);
    this.players.set(p.id, entity);
    this.ui.updateStats({ playersCount: this.players.size });
  }

  _removePlayer(id) {
    const entity = this.players.get(id);
    if (!entity) return;
    this.scene.remove(entity.group);
    entity.dispose();
    this.players.delete(id);
    this.ui.updateStats({ playersCount: this.players.size });
  }

  _handleSnapshot(snapshot) {
    if (!this.inGame) return;
    for (const state of snapshot.players) {
      if (state.id === this.selfId) {
        this.ui.updateStats({ score: state.score });
        continue;
      }
      if (!this.players.has(state.id)) {
        this._spawnOrUpdatePlayer(state, false);
      } else {
        this.players.get(state.id).applyNetworkState(state);
      }
    }
    this.ui.updateStats({ playersCount: this.players.size });
  }

  _handleCorrection(corr) {
    const self = this.players.get(this.selfId);
    if (!self) return;
    self.setImmediateTransform(corr.x, corr.y, corr.z, corr.rotY);
  }

  _buildCollectibles(items) {
    for (const entry of this.collectibleMeshes.values()) {
      this.scene.remove(entry.mesh);
    }
    this.collectibleMeshes.clear();

    for (const item of items) {
      const geo =
        item.type === 'esporo-luminoso'
          ? new THREE.OctahedronGeometry(0.42, 0)
          : new THREE.SphereGeometry(0.32, 12, 10);
      const mat = new THREE.MeshStandardMaterial({
        color: item.color,
        emissive: item.color,
        emissiveIntensity: 0.45,
        roughness: 0.25
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(item.x, item.y, item.z);
      mesh.visible = item.available;
      mesh.castShadow = true;
      this.scene.add(mesh);
      this.collectibleMeshes.set(item.id, { data: item, mesh });
    }
  }

  _setCollectibleVisible(itemId, visible) {
    const entry = this.collectibleMeshes.get(itemId);
    if (entry) {
      entry.data.available = visible;
      entry.mesh.visible = visible;
    }
  }

  _updateLocalPlayer(dt, elapsedSec) {
    const self = this.players.get(this.selfId);
    if (!self) return;

    let forward = 0;
    let strafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;

    const isMoving = forward !== 0 || strafe !== 0;
    const isRunning = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const speed = isRunning ? 11.2 : 6.8;
    let anim = 'idle';

    if (isMoving) {
      anim = isRunning ? 'run' : 'walk';
      const moveAngle = Math.atan2(strafe, forward);
      const worldAngle = this.camYaw + Math.PI - moveAngle;
      const dx = Math.sin(worldAngle) * speed * dt;
      const dz = Math.cos(worldAngle) * speed * dt;

      let nx = self.group.position.x + dx;
      let nz = self.group.position.z + dz;
      const dist = Math.hypot(nx, nz);
      if (dist > WORLD_CONFIG.radius - 0.5) {
        const ratio = (WORLD_CONFIG.radius - 0.5) / dist;
        nx *= ratio;
        nz *= ratio;
      }

      const ny = getTerrainHeight(nx, nz);
      self.group.position.set(nx, ny, nz);
      self.group.rotation.y = worldAngle;
    }

    self.setAnimation(anim);

    const now = performance.now();
    if (now - this.lastNetSend >= 50) {
      this.lastNetSend = now;
      this.network.sendMove({
        x: self.group.position.x,
        y: self.group.position.y,
        z: self.group.position.z,
        rotY: self.group.rotation.y,
        anim
      });
    }

    const camDist = 6.2;
    const targetCamPos = new THREE.Vector3(
      self.group.position.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * camDist,
      self.group.position.y + 1.3 + Math.sin(this.camPitch) * camDist,
      self.group.position.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * camDist
    );
    this.camera.position.lerp(targetCamPos, 1 - Math.exp(-10 * dt));
    this.camera.lookAt(
      self.group.position.x,
      self.group.position.y + 1.15,
      self.group.position.z
    );

    const region = WORLD_REGIONS.find(
      (r) => Math.hypot(self.group.position.x - r.x, self.group.position.z - r.z) <= r.radius
    );
    this.ui.updateStats({ regionName: region ? region.name : 'Trilhas do Jardim' });

    this._updateNearestInteractable(self.group.position, elapsedSec);
  }

  _updateNearestInteractable(playerPos, elapsedSec) {
    let bestItem = null;
    let bestDist = Infinity;

    for (const { data, mesh } of this.collectibleMeshes.values()) {
      if (!data.available) continue;
      mesh.position.y = data.y + Math.sin(elapsedSec * 2.8 + data.x) * 0.18;
      mesh.rotation.y = elapsedSec * 1.6;

      const d = Math.hypot(playerPos.x - data.x, playerPos.z - data.z);
      if (d <= WORLD_CONFIG.interactRadius && d < bestDist) {
        bestDist = d;
        bestItem = data;
      }
    }

    const nearestNpc = this.npcController.findNearestInteractable(
      playerPos,
      WORLD_CONFIG.interactRadius
    );

    if (bestItem) {
      this.nearestTarget = { kind: 'collect', id: bestItem.id };
      this.ui.setInteractPrompt(`Coletar ${bestItem.label}`);
    } else if (nearestNpc) {
      this.nearestTarget = { kind: 'npc', id: nearestNpc.id };
      this.ui.setInteractPrompt(`Conversar com ${nearestNpc.name}`);
    } else {
      this.nearestTarget = null;
      this.ui.setInteractPrompt(null);
    }
  }

  _triggerInteraction() {
    if (!this.nearestTarget) return;
    if (this.nearestTarget.kind === 'collect') {
      this.network.collectItem(this.nearestTarget.id);
    } else if (this.nearestTarget.kind === 'npc') {
      this.network.interactNpc(this.nearestTarget.id);
    }
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const elapsed = this.clock.elapsedTime;

    this.floraBuilder.update(elapsed);
    this.environment.update(dt, elapsed);

    if (this.inGame) {
      this._updateLocalPlayer(dt, elapsed);
    } else {
      const angle = elapsed * 0.12;
      this.camera.position.set(Math.cos(angle) * 20, 6.5, Math.sin(angle) * 20);
      this.camera.lookAt(0, 3.0, 0);
    }

    const selfPos = this.players.get(this.selfId)?.group.position || null;
    this.npcController.update(elapsed, selfPos);

    for (const player of this.players.values()) {
      player.update(dt);
    }

    this.renderer.render(this.scene, this.camera);
  }
}

const app = new MicroGardenApp();
app.init();
