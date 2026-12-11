import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { getCharacterById, CHARACTERS } from '/data/characters.js';

function normalizeNodeName(name = '') {
  return name.replace(/[._\s]/g, '').toLowerCase();
}

export class ModelFactory {
  constructor() {
    this.loader = new GLTFLoader();
    this.gltfCache = new Map();
  }

  loadGltfCached(url) {
    if (!url) return Promise.resolve(null);
    if (!this.gltfCache.has(url)) {
      const promise = this.loader
        .loadAsync(url)
        .then((gltf) => gltf)
        .catch((err) => {
          console.info(`[ModelFactory] Usando fallback procedural para "${url}" (${err?.message || 'arquivo ausente'}).`);
          return null;
        });
      this.gltfCache.set(url, promise);
    }
    return this.gltfCache.get(url);
  }

  async createCharacterAvatar(characterId) {
    const def = getCharacterById(characterId) || CHARACTERS[0];
    const gltf = await this.loadGltfCached(def.modelUrl);

    if (gltf) {
      const extracted = this._extractCharacterFromPack(gltf, def);
      if (extracted) return extracted;
    }

    return this._createProceduralCharacter(def);
  }

  _extractCharacterFromPack(gltf, def) {
    const clonedRoot = SkeletonUtils.clone(gltf.scene);
    clonedRoot.updateMatrixWorld(true);

    const targetArmatureNorm = normalizeNodeName(def.glbArmatureName || '');
    const allArmatureNames = new Set(
      CHARACTERS.map((c) => normalizeNodeName(c.glbArmatureName || ''))
    );

    let matchedByArmature = false;
    clonedRoot.traverse((node) => {
      const norm = normalizeNodeName(node.name);
      if (allArmatureNames.has(norm)) {
        const isTarget = norm === targetArmatureNorm;
        node.visible = isTarget;
        if (isTarget) matchedByArmature = true;
      }
    });

    // Fallback por posição X se o GLB tiver nomes diferentes
    let keptMeshes = 0;
    const slotCenterX = def.glbOffsetX ?? 0;
    const slotHalfWidth = 2.0;

    clonedRoot.traverse((node) => {
      if (!node.isMesh) return;
      node.castShadow = true;
      node.receiveShadow = true;

      if (matchedByArmature) {
        let ancestor = node;
        let visibleInHierarchy = true;
        while (ancestor) {
          if (!ancestor.visible) {
            visibleInHierarchy = false;
            break;
          }
          ancestor = ancestor.parent;
        }
        if (visibleInHierarchy) keptMeshes += 1;
      } else {
        const box = new THREE.Box3().setFromObject(node);
        const center = new THREE.Vector3();
        box.getCenter(center);
        if (Math.abs(center.x - slotCenterX) > slotHalfWidth) {
          node.visible = false;
        } else {
          keptMeshes += 1;
        }
      }
    });

    if (keptMeshes === 0) return null;

    // Mede apenas as malhas visíveis do personagem selecionado
    const visibleBox = new THREE.Box3();
    clonedRoot.traverse((node) => {
      if (!node.isMesh) return;
      let ancestor = node;
      while (ancestor) {
        if (!ancestor.visible) return;
        ancestor = ancestor.parent;
      }
      visibleBox.expandByObject(node);
    });

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    visibleBox.getSize(size);
    visibleBox.getCenter(center);

    const scale = (def.targetHeight || 1.05) / Math.max(size.y, 0.01);
    const pivot = new THREE.Group();

    clonedRoot.scale.setScalar(scale);
    clonedRoot.position.set(
      -center.x * scale,
      -visibleBox.min.y * scale,
      -center.z * scale
    );
    pivot.add(clonedRoot);

    const mixer = new THREE.AnimationMixer(clonedRoot);
    const actions = this._mapCharacterAnimations(mixer, gltf.animations || [], def);
    let currentAnim = null;

    const playAnimation = (name) => {
      const targetKey = actions[name] ? name : 'idle';
      if (currentAnim === targetKey || !actions[targetKey]) return;
      const next = actions[targetKey];
      const prev = currentAnim ? actions[currentAnim] : null;
      next.action.timeScale = next.speed;
      next.action.reset().fadeIn(0.18).play();
      if (prev && prev.action !== next.action) {
        prev.action.fadeOut(0.18);
      }
      currentAnim = targetKey;
    };

    playAnimation('idle');

    return {
      object: pivot,
      isGltf: true,
      playAnimation,
      update: (dt) => mixer.update(dt)
    };
  }

  _mapCharacterAnimations(mixer, clips, def) {
    const actions = {};
    if (clips.length === 0) return actions;

    const prefix = (def.glbArmatureName || '').toLowerCase() + '|';
    const matchingClips = clips.filter((c) => (c.name || '').toLowerCase().startsWith(prefix));
    const pool = matchingClips.length > 0 ? matchingClips : clips;

    const findClip = (keyword) =>
      pool.find((c) => (c.name || '').toLowerCase().includes(keyword));

    const idleClip = findClip('idle') || pool[0];
    const runClip = findClip('run') || findClip('walk') || idleClip;
    const walkClip = findClip('walk') || runClip;
    const jumpClip = findClip('jump');

    actions.idle = { action: mixer.clipAction(idleClip), speed: 1.0 };
    actions.walk = { action: mixer.clipAction(walkClip), speed: walkClip === runClip ? 0.65 : 1.0 };
    actions.run = { action: mixer.clipAction(runClip), speed: 1.15 };
    if (jumpClip) {
      actions.interact = { action: mixer.clipAction(jumpClip), speed: 1.0 };
    }

    return actions;
  }

  _createProceduralCharacter(def) {
    const group = new THREE.Group();
    const colors = def.fallbackColors;

    const bodyMat = new THREE.MeshStandardMaterial({ color: colors.body, roughness: 0.45 });
    const headMat = new THREE.MeshStandardMaterial({ color: colors.head, roughness: 0.4 });
    const visorMat = new THREE.MeshStandardMaterial({
      color: colors.visor,
      emissive: colors.visor,
      emissiveIntensity: 0.25,
      roughness: 0.2
    });
    const limbMat = new THREE.MeshStandardMaterial({ color: colors.limbs, roughness: 0.6 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.34, 6, 12), bodyMat);
    body.position.y = 0.46;
    body.castShadow = true;
    group.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), headMat);
    head.position.y = 0.86;
    head.castShadow = true;
    group.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.12), visorMat);
    visor.position.set(0, 0.88, 0.16);
    group.add(visor);

    const antennaGeo = new THREE.CylinderGeometry(0.015, 0.02, 0.26, 6);
    const antL = new THREE.Mesh(antennaGeo, limbMat);
    antL.position.set(-0.09, 1.12, 0.04);
    antL.rotation.z = 0.28;
    const antR = new THREE.Mesh(antennaGeo, limbMat);
    antR.position.set(0.09, 1.12, 0.04);
    antR.rotation.z = -0.28;
    group.add(antL, antR);

    const legGeo = new THREE.CylinderGeometry(0.045, 0.04, 0.28, 8);
    const legL = new THREE.Mesh(legGeo, limbMat);
    legL.position.set(-0.11, 0.14, 0);
    const legR = new THREE.Mesh(legGeo, limbMat);
    legR.position.set(0.11, 0.14, 0);
    group.add(legL, legR);

    let animState = 'idle';
    let clock = 0;

    return {
      object: group,
      isGltf: false,
      playAnimation: (name) => {
        animState = name || 'idle';
      },
      update: (dt) => {
        clock += dt;
        if (animState === 'walk' || animState === 'run') {
          const freq = animState === 'run' ? 14 : 9;
          const amp = animState === 'run' ? 0.65 : 0.4;
          legL.rotation.x = Math.sin(clock * freq) * amp;
          legR.rotation.x = -Math.sin(clock * freq) * amp;
          body.position.y = 0.46 + Math.abs(Math.sin(clock * freq)) * 0.06;
          head.position.y = 0.86 + Math.abs(Math.sin(clock * freq)) * 0.06;
        } else {
          legL.rotation.x *= 0.85;
          legR.rotation.x *= 0.85;
          const breathe = Math.sin(clock * 2.5) * 0.02;
          body.position.y = 0.46 + breathe;
          head.position.y = 0.86 + breathe;
        }
        antL.rotation.x = Math.sin(clock * 4) * 0.12;
        antR.rotation.x = Math.cos(clock * 4) * 0.12;
      }
    };
  }

  async createNpcModel(npcDef) {
    if (npcDef.modelUrl) {
      const gltf = await this.loadGltfCached(npcDef.modelUrl);
      if (gltf) {
        const clone = SkeletonUtils.clone(gltf.scene);
        return { root: clone, parts: {} };
      }
    }

    const root = new THREE.Group();
    const parts = {};

    switch (npcDef.archetype) {
      case 'flower': {
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.24, 3.2, 10),
          new THREE.MeshStandardMaterial({ color: npcDef.colors.stem, roughness: 0.7 })
        );
        stem.position.y = 1.6;
        stem.castShadow = true;
        root.add(stem);

        const headGroup = new THREE.Group();
        headGroup.position.y = 3.2;
        const center = new THREE.Mesh(
          new THREE.SphereGeometry(0.55, 14, 12),
          new THREE.MeshStandardMaterial({ color: npcDef.colors.center, roughness: 0.5 })
        );
        headGroup.add(center);

        parts.petals = [];
        const petalGeo = new THREE.ConeGeometry(0.38, 1.1, 8);
        const petalMat = new THREE.MeshStandardMaterial({ color: npcDef.colors.petals, roughness: 0.4 });
        for (let i = 0; i < 8; i++) {
          const angle = (i / 8) * Math.PI * 2;
          const pivot = new THREE.Group();
          pivot.rotation.y = angle;
          const petal = new THREE.Mesh(petalGeo, petalMat);
          petal.position.set(0, 0.45, 0.55);
          petal.rotation.x = Math.PI * 0.35;
          pivot.add(petal);
          headGroup.add(pivot);
          parts.petals.push(petal);
        }
        parts.head = headGroup;
        root.add(headGroup);
        break;
      }

      case 'ant': {
        const mat = new THREE.MeshStandardMaterial({ color: npcDef.colors.body, roughness: 0.35 });
        const seg1 = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), mat);
        seg1.position.set(0, 0.5, -0.55);
        const seg2 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mat);
        seg2.position.set(0, 0.52, 0);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), mat);
        head.position.set(0, 0.58, 0.48);

        const cargo = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.32, 0),
          new THREE.MeshStandardMaterial({ color: npcDef.colors.cargo, roughness: 0.85 })
        );
        cargo.position.set(0, 1.0, -0.1);
        cargo.castShadow = true;
        parts.cargo = cargo;
        root.add(seg1, seg2, head, cargo);
        break;
      }

      case 'beetle': {
        const shellMat = new THREE.MeshStandardMaterial({
          color: npcDef.colors.shell,
          metalness: 0.55,
          roughness: 0.25
        });
        const shell = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), shellMat);
        shell.scale.set(1.0, 0.65, 1.35);
        shell.position.y = 0.65;
        shell.castShadow = true;

        const horn = new THREE.Mesh(
          new THREE.ConeGeometry(0.14, 0.85, 8),
          new THREE.MeshStandardMaterial({ color: npcDef.colors.shine, metalness: 0.6, roughness: 0.2 })
        );
        horn.position.set(0, 0.85, 1.25);
        horn.rotation.x = Math.PI * 0.35;
        parts.body = shell;
        root.add(shell, horn);
        break;
      }

      case 'ladybug': {
        const shell = new THREE.Mesh(
          new THREE.SphereGeometry(0.55, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
          new THREE.MeshStandardMaterial({ color: npcDef.colors.shell, roughness: 0.25 })
        );
        shell.position.y = 0.35;
        shell.castShadow = true;

        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 12, 10),
          new THREE.MeshStandardMaterial({ color: npcDef.colors.head, roughness: 0.4 })
        );
        head.position.set(0, 0.42, 0.52);

        const spotMat = new THREE.MeshStandardMaterial({ color: npcDef.colors.spots });
        for (const [sx, sy, sz] of [[-0.22, 0.72, 0.1], [0.22, 0.72, 0.1], [0, 0.82, -0.22]]) {
          const spot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), spotMat);
          spot.position.set(sx, sy, sz);
          root.add(spot);
        }
        root.add(shell, head);
        break;
      }

      case 'caterpillar':
      default: {
        const bodyMat = new THREE.MeshStandardMaterial({ color: npcDef.colors.body, roughness: 0.5 });
        parts.segments = [];
        for (let i = 0; i < 5; i++) {
          const r = 0.34 - i * 0.025;
          const seg = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), bodyMat);
          seg.position.set(0, r + 0.05, 0.8 - i * 0.48);
          seg.castShadow = true;
          root.add(seg);
          parts.segments.push(seg);
        }
        break;
      }
    }

    return { root, parts };
  }
}
