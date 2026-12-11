import * as THREE from 'three';
import { WORLD_CONFIG } from '/data/world.js';

export class EnvironmentEffects {
  constructor(scene) {
    this.scene = scene;
    this.pollenSystem = null;
    this.dewSystem = null;
    this.pollenVelocities = [];
    this.sunBeams = [];
  }

  init() {
    this.scene.background = new THREE.Color(0x8ecae6);
    this.scene.fog = new THREE.FogExp2(0x9bd1b8, 0.0095);

    const hemi = new THREE.HemisphereLight(0xd9f99d, 0x2c4a2e, 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff4d2, 2.0);
    sun.position.set(42, 78, 28);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 190;
    const d = 75;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    this._createSunBeams();
    this._createPollenParticles();
    this._createDewSparkles();
  }

  _createSunBeams() {
    const beamGeo = new THREE.ConeGeometry(8.5, 65, 16, 1, true);
    const beamPositions = [
      [-12, 26, -10],
      [16, 28, 6],
      [-20, 26, 20],
      [26, 28, -18]
    ];

    for (const [x, y, z] of beamPositions) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfef3c7,
        transparent: true,
        opacity: 0.065,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      const beam = new THREE.Mesh(beamGeo, mat);
      beam.position.set(x, y, z);
      beam.rotation.z = -0.26;
      beam.rotation.x = 0.15;
      this.scene.add(beam);
      this.sunBeams.push({ mesh: beam, baseOpacity: 0.065, phase: x * 0.3 });
    }
  }

  _createPollenParticles() {
    const count = 450;
    const positions = new Float32Array(count * 3);
    const spread = WORLD_CONFIG.radius * 1.4;

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * spread;
      positions[i * 3 + 1] = 0.5 + Math.random() * 24;
      positions[i * 3 + 2] = (Math.random() - 0.5) * spread;
      this.pollenVelocities.push({
        vx: (Math.random() - 0.5) * 0.45,
        vy: 0.12 + Math.random() * 0.25,
        vz: (Math.random() - 0.5) * 0.45,
        phase: Math.random() * Math.PI * 2
      });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfef08a,
      size: 0.28,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.pollenSystem = new THREE.Points(geo, mat);
    this.scene.add(this.pollenSystem);
  }

  _createDewSparkles() {
    const count = 240;
    const positions = new Float32Array(count * 3);
    const spread = WORLD_CONFIG.radius * 1.25;

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * spread;
      positions[i * 3 + 1] = 0.3 + Math.random() * 6.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * spread;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xbae6fd,
      size: 0.2,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.dewSystem = new THREE.Points(geo, mat);
    this.scene.add(this.dewSystem);
  }

  update(dt, elapsedSec) {
    if (this.pollenSystem) {
      const posAttr = this.pollenSystem.geometry.attributes.position;
      for (let i = 0; i < this.pollenVelocities.length; i++) {
        const v = this.pollenVelocities[i];
        let x = posAttr.getX(i) + (v.vx + Math.sin(elapsedSec + v.phase) * 0.25) * dt;
        let y = posAttr.getY(i) + v.vy * dt;
        let z = posAttr.getZ(i) + (v.vz + Math.cos(elapsedSec * 0.8 + v.phase) * 0.25) * dt;

        if (y > 25) y = 0.6;
        if (Math.abs(x) > WORLD_CONFIG.radius) x *= -0.9;
        if (Math.abs(z) > WORLD_CONFIG.radius) z *= -0.9;

        posAttr.setXYZ(i, x, y, z);
      }
      posAttr.needsUpdate = true;
    }

    if (this.dewSystem) {
      this.dewSystem.material.opacity = 0.45 + Math.sin(elapsedSec * 2.2) * 0.25;
    }

    for (const beam of this.sunBeams) {
      beam.mesh.material.opacity =
        beam.baseOpacity + Math.sin(elapsedSec * 0.6 + beam.phase) * 0.02;
    }
  }
}
