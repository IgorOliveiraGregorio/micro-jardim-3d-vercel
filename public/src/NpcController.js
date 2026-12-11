import * as THREE from 'three';
import { getTerrainHeight } from '/data/world.js';
import { createNametagSprite } from './PlayerEntity.js';

export class NpcController {
  constructor(scene, registry, modelFactory) {
    this.scene = scene;
    this.registry = registry;
    this.modelFactory = modelFactory;
    this.npcs = [];
  }

  async init() {
    for (const def of this.registry.listNpcs()) {
      const { root, parts } = await this.modelFactory.createNpcModel(def);
      const y = getTerrainHeight(def.position.x, def.position.z);
      root.position.set(def.position.x, y, def.position.z);

      const tag = createNametagSprite(def.name, {
        bgColor: 'rgba(120, 53, 15, 0.82)',
        textColor: '#fef08a'
      });
      tag.position.set(0, def.archetype === 'flower' ? 4.4 : 2.1, 0);
      root.add(tag);

      this.scene.add(root);
      this.npcs.push({
        def,
        root,
        parts,
        baseX: def.position.x,
        baseZ: def.position.z,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  update(elapsedSec, playerPos) {
    for (const npc of this.npcs) {
      const { def, root, parts, baseX, baseZ, phase } = npc;
      const dist = playerPos
        ? Math.hypot(playerPos.x - root.position.x, playerPos.z - root.position.z)
        : 999;
      const isNear = dist < 7.0;

      if (def.behavior === 'bloom-on-approach' && parts.petals) {
        const targetTilt = isNear ? Math.PI * 0.46 : Math.PI * 0.22;
        for (const petal of parts.petals) {
          petal.rotation.x += (targetTilt - petal.rotation.x) * 0.08;
        }
        if (isNear && playerPos && parts.head) {
          const angle = Math.atan2(playerPos.x - root.position.x, playerPos.z - root.position.z);
          root.rotation.y += (angle - root.rotation.y) * 0.05;
        }
      } else if (def.behavior === 'patrol-carry') {
        const r = def.patrolRadius || 2.5;
        const t = elapsedSec * 0.6 + phase;
        const nx = baseX + Math.cos(t) * r;
        const nz = baseZ + Math.sin(t) * r;
        const ny = getTerrainHeight(nx, nz);
        root.position.set(nx, ny, nz);
        root.rotation.y = -t;
        if (parts.cargo) {
          parts.cargo.position.y = 1.0 + Math.abs(Math.sin(elapsedSec * 7)) * 0.06;
        }
      } else if (def.behavior === 'guard-bob') {
        root.position.y = getTerrainHeight(baseX, baseZ) + (isNear ? Math.abs(Math.sin(elapsedSec * 5)) * 0.14 : 0);
        if (isNear && playerPos) {
          root.rotation.y = Math.atan2(playerPos.x - root.position.x, playerPos.z - root.position.z);
        }
      } else if (def.behavior === 'hover-flutter') {
        const hop = Math.abs(Math.sin(elapsedSec * (isNear ? 6.5 : 3.2) + phase)) * (isNear ? 0.45 : 0.15);
        root.position.y = getTerrainHeight(baseX, baseZ) + hop;
        root.rotation.y = elapsedSec * 0.7 + phase;
      } else if (def.behavior === 'wiggle-rest' && parts.segments) {
        parts.segments.forEach((seg, idx) => {
          seg.position.x = Math.sin(elapsedSec * 2.5 + idx * 0.8 + phase) * 0.12;
        });
      }
    }
  }

  findNearestInteractable(playerPos, maxRadius) {
    let best = null;
    let bestDist = Infinity;
    for (const npc of this.npcs) {
      const dist = Math.hypot(
        playerPos.x - npc.def.position.x,
        playerPos.z - npc.def.position.z
      );
      if (dist <= maxRadius + npc.def.radius && dist < bestDist) {
        best = npc.def;
        bestDist = dist;
      }
    }
    return best;
  }
}
