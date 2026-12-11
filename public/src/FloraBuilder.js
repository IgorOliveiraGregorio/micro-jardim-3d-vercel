import * as THREE from 'three';
import { WORLD_CONFIG, STATIC_OBSTACLES, getTerrainHeight } from '/data/world.js';

function createRng(seed = 1337) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class FloraBuilder {
  constructor(scene, registry) {
    this.scene = scene;
    this.registry = registry;
    this.windUniform = { value: 0 };
    this.animatedCanopies = [];
  }

  buildAll() {
    this._buildTerrain();
    this._buildObstacles();
    this._buildInstancedFlora();
  }

  update(elapsedSec) {
    this.windUniform.value = elapsedSec;
    for (const item of this.animatedCanopies) {
      item.mesh.rotation.z = Math.sin(elapsedSec * 0.9 + item.phase) * item.sway;
      item.mesh.rotation.x = Math.cos(elapsedSec * 0.7 + item.phase) * item.sway * 0.6;
    }
  }

  _applyWindShader(material, strength = 0.25) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = this.windUniform;
      shader.vertexShader = `uniform float uWindTime;\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float heightFactor = max(0.0, position.y);
        #ifdef USE_INSTANCING
          float windPhase = instanceMatrix[3].x * 0.25 + instanceMatrix[3].z * 0.25;
        #else
          float windPhase = position.x * 0.35 + position.z * 0.35;
        #endif
        float sway = sin(uWindTime * 1.8 + windPhase) * ${strength.toFixed(3)} * heightFactor;
        transformed.x += sway;
        transformed.z += sway * 0.45;
        `
      );
    };
    return material;
  }

  _buildTerrain() {
    const size = WORLD_CONFIG.radius * 2.4;
    const geo = new THREE.PlaneGeometry(size, size, 96, 96);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cMoss = new THREE.Color(0x3a6b35);
    const cSoil = new THREE.Color(0x4a3b2c);
    const cClear = new THREE.Color(0x4d8241);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);

      const dist = Math.hypot(x, z);
      const blend = Math.min(1, dist / WORLD_CONFIG.radius);
      tmp.copy(cClear).lerp(cMoss, blend * 0.75);
      if (y < -0.5) tmp.lerp(cSoil, 0.35);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
      metalness: 0.0
    });
    const ground = new THREE.Mesh(geo, mat);
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  _buildObstacles() {
    for (const obs of STATIC_OBSTACLES) {
      const groundY = getTerrainHeight(obs.x, obs.z);
      if (obs.kind === 'tree') {
        const species = this.registry.getFlora(obs.speciesId);
        if (species) {
          this._buildColossalTree(species, obs.x, groundY, obs.z, obs.scale || 1);
        }
      } else if (obs.kind === 'rock') {
        this._buildMountainRock(obs, groundY);
      }
    }
  }

  _buildColossalTree(species, x, y, z, scale) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const trunkH = species.height * scale;
    const trunkR = species.trunkRadius * scale;
    const trunkMat = new THREE.MeshStandardMaterial({
      color: species.trunkColor,
      roughness: 0.92
    });

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(trunkR * 0.52, trunkR * 1.15, trunkH, 14),
      trunkMat
    );
    trunk.position.y = trunkH * 0.5 - 0.8;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const rootMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(trunkR * 0.18, trunkR * 0.36, trunkR * 2.4, 8),
        trunkMat
      );
      rootMesh.position.set(
        Math.cos(angle) * trunkR * 1.05,
        trunkR * 0.55,
        Math.sin(angle) * trunkR * 1.05
      );
      rootMesh.rotation.z = -Math.cos(angle) * 0.95;
      rootMesh.rotation.x = Math.sin(angle) * 0.95;
      rootMesh.castShadow = true;
      group.add(rootMesh);
    }

    const canopyGroup = new THREE.Group();
    canopyGroup.position.y = trunkH * 0.82;
    const canopyMat = new THREE.MeshStandardMaterial({
      color: species.canopyColor,
      roughness: 0.8
    });

    const layers = species.canopyLayers || 3;
    for (let i = 0; i < layers; i++) {
      const radius = trunkR * (4.4 - i * 0.75);
      const blob = new THREE.Mesh(new THREE.DodecahedronGeometry(radius, 1), canopyMat);
      blob.scale.set(1.15, 0.65, 1.15);
      blob.position.set(
        Math.sin(i * 2.1) * trunkR * 0.9,
        i * radius * 0.45,
        Math.cos(i * 2.1) * trunkR * 0.9
      );
      blob.castShadow = true;
      canopyGroup.add(blob);
    }

    group.add(canopyGroup);
    this.animatedCanopies.push({
      mesh: canopyGroup,
      sway: species.swayStrength * 0.35,
      phase: x * 0.2 + z * 0.2
    });
    this.scene.add(group);
  }

  _buildMountainRock(obs, groundY) {
    const geo = new THREE.DodecahedronGeometry(obs.radius, 1);
    const mat = new THREE.MeshStandardMaterial({
      color: obs.color,
      roughness: 0.88,
      flatShading: true
    });
    const rock = new THREE.Mesh(geo, mat);
    rock.scale.set(1.1, obs.height / obs.radius, 1.05);
    rock.position.set(obs.x, groundY + obs.height * 0.32, obs.z);
    rock.rotation.y = (obs.x + obs.z) * 0.3;
    rock.castShadow = true;
    rock.receiveShadow = true;
    this.scene.add(rock);
  }

  _buildInstancedFlora() {
    const rng = createRng(2026);
    const dummy = new THREE.Object3D();

    for (const species of this.registry.listFlora()) {
      if (species.category === 'tree') continue;

      if (species.category === 'grass') {
        this._buildGrassForest(species, rng, dummy);
      } else if (species.category === 'flower') {
        this._buildInstancedFlowers(species, rng, dummy);
      } else if (species.category === 'mushroom') {
        this._buildInstancedMushrooms(species, rng, dummy);
      } else if (species.category === 'canopyLeaf' || species.category === 'bush') {
        this._buildInstancedLeavesAndBushes(species, rng, dummy);
      }
    }
  }

  _sampleValidPosition(rng, minR = 8, maxR = WORLD_CONFIG.radius - 4) {
    for (let attempt = 0; attempt < 20; attempt++) {
      const angle = rng() * Math.PI * 2;
      const r = minR + Math.sqrt(rng()) * (maxR - minR);
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const collides = STATIC_OBSTACLES.some(
        (obs) => Math.hypot(x - obs.x, z - obs.z) < obs.radius + 2.2
      );
      if (!collides) return { x, z, y: getTerrainHeight(x, z) };
    }
    return { x: minR, z: 0, y: getTerrainHeight(minR, 0) };
  }

  _buildGrassForest(species, rng, dummy) {
    const count = species.instanceCount || 2000;
    const bladeGeo = new THREE.ConeGeometry(0.18, 6.2, 4, 3);
    bladeGeo.translate(0, 3.1, 0);

    const mat = this._applyWindShader(
      new THREE.MeshStandardMaterial({
        color: species.primaryColor,
        roughness: 0.78
      }),
      species.swayStrength
    );

    const mesh = new THREE.InstancedMesh(bladeGeo, mat, count);
    mesh.receiveShadow = true;

    const color = new THREE.Color();
    const baseColor = new THREE.Color(species.primaryColor);
    const tipColor = new THREE.Color(species.tipColor || 0x84cc16);

    for (let i = 0; i < count; i++) {
      const { x, y, z } = this._sampleValidPosition(rng, 10, WORLD_CONFIG.radius - 2);
      const hScale = 0.65 + rng() * 1.15;
      dummy.position.set(x, y - 0.1, z);
      dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
      dummy.scale.set(0.8 + rng() * 0.5, hScale, 0.8 + rng() * 0.5);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      color.copy(baseColor).lerp(tipColor, rng() * 0.65);
      mesh.setColorAt(i, color);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.scene.add(mesh);
  }

  _buildInstancedFlowers(species, rng, dummy) {
    const count = species.instanceCount || 24;
    const stemGeo = new THREE.CylinderGeometry(0.14, 0.22, 7.5, 7);
    stemGeo.translate(0, 3.75, 0);

    const blossomGeo =
      species.id === 'dente-de-leao'
        ? new THREE.IcosahedronGeometry(1.45, 1)
        : new THREE.ConeGeometry(1.85, 1.35, 8);
    blossomGeo.translate(0, 7.7, 0);

    const stemMat = this._applyWindShader(
      new THREE.MeshStandardMaterial({ color: species.stemColor, roughness: 0.75 }),
      species.swayStrength
    );
    const petalMat = this._applyWindShader(
      new THREE.MeshStandardMaterial({ color: species.petalColor, roughness: 0.45 }),
      species.swayStrength
    );

    const stems = new THREE.InstancedMesh(stemGeo, stemMat, count);
    const blossoms = new THREE.InstancedMesh(blossomGeo, petalMat, count);
    blossoms.castShadow = true;

    const [minS, maxS] = species.scaleRange || [1, 1.8];
    for (let i = 0; i < count; i++) {
      const { x, y, z } = this._sampleValidPosition(rng, 12, WORLD_CONFIG.radius - 6);
      const s = minS + rng() * (maxS - minS);
      dummy.position.set(x, y - 0.15, z);
      dummy.rotation.set((rng() - 0.5) * 0.18, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      stems.setMatrixAt(i, dummy.matrix);
      blossoms.setMatrixAt(i, dummy.matrix);
    }

    stems.instanceMatrix.needsUpdate = true;
    blossoms.instanceMatrix.needsUpdate = true;
    this.scene.add(stems, blossoms);
  }

  _buildInstancedMushrooms(species, rng, dummy) {
    const count = species.instanceCount || 25;
    const stemGeo = new THREE.CylinderGeometry(0.42, 0.58, 3.4, 10);
    stemGeo.translate(0, 1.7, 0);

    const capGeo = new THREE.SphereGeometry(2.1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
    capGeo.translate(0, 3.1, 0);

    const stemMat = new THREE.MeshStandardMaterial({ color: species.stemColor, roughness: 0.7 });
    const capMat = new THREE.MeshStandardMaterial({
      color: species.capColor,
      emissive: species.emissiveColor || 0x000000,
      emissiveIntensity: species.emissiveColor ? 0.45 : 0,
      roughness: 0.45
    });

    const stems = new THREE.InstancedMesh(stemGeo, stemMat, count);
    const caps = new THREE.InstancedMesh(capGeo, capMat, count);
    caps.castShadow = true;
    caps.receiveShadow = true;

    const [minS, maxS] = species.scaleRange || [1.2, 2.4];
    for (let i = 0; i < count; i++) {
      const { x, y, z } = this._sampleValidPosition(rng, 11, WORLD_CONFIG.radius - 6);
      const s = minS + rng() * (maxS - minS);
      dummy.position.set(x, y - 0.15, z);
      dummy.rotation.set((rng() - 0.5) * 0.15, rng() * Math.PI * 2, (rng() - 0.5) * 0.15);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      stems.setMatrixAt(i, dummy.matrix);
      caps.setMatrixAt(i, dummy.matrix);
    }

    stems.instanceMatrix.needsUpdate = true;
    caps.instanceMatrix.needsUpdate = true;
    this.scene.add(stems, caps);
  }

  _buildInstancedLeavesAndBushes(species, rng, dummy) {
    const count = species.instanceCount || 24;
    const isCanopyLeaf = species.category === 'canopyLeaf';

    const geo = isCanopyLeaf
      ? new THREE.CylinderGeometry(2.8, 0.35, 4.4, 6)
      : new THREE.DodecahedronGeometry(1.7, 0);
    geo.translate(0, isCanopyLeaf ? 2.2 : 1.1, 0);

    const mat = this._applyWindShader(
      new THREE.MeshStandardMaterial({
        color: species.primaryColor,
        roughness: 0.65,
        flatShading: !isCanopyLeaf
      }),
      species.swayStrength
    );

    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const [minS, maxS] = species.scaleRange || [2, 3.5];
    for (let i = 0; i < count; i++) {
      const { x, y, z } = this._sampleValidPosition(rng, 9, WORLD_CONFIG.radius - 8);
      const s = minS + rng() * (maxS - minS);
      dummy.position.set(x, y - 0.1, z);
      dummy.rotation.set(0, rng() * Math.PI * 2, (rng() - 0.5) * 0.2);
      dummy.scale.set(s, isCanopyLeaf ? s * 0.75 : s * 0.65, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
    this.scene.add(mesh);
  }
}
