import * as THREE from 'three';

export function createNametagSprite(text, { bgColor = 'rgba(10, 26, 18, 0.78)', textColor = '#f8fafc' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.font = 'bold 42px "Segoe UI", sans-serif';
  const metrics = ctx.measureText(text);
  const padX = 36;
  const boxW = Math.min(490, Math.max(160, metrics.width + padX * 2));
  const boxH = 74;
  const x = (canvas.width - boxW) / 2;
  const y = (canvas.height - boxH) / 2;

  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, boxH, 24);
  ctx.fill();

  ctx.strokeStyle = 'rgba(110, 231, 183, 0.65)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2, boxW - 24);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.2, 0.55, 1);
  sprite.renderOrder = 999;
  return sprite;
}

export class PlayerEntity {
  constructor({ id, name, characterId, isLocal = false, modelFactory }) {
    this.id = id;
    this.name = name;
    this.characterId = characterId;
    this.isLocal = isLocal;

    this.group = new THREE.Group();
    this.avatar = null;
    this.nametag = createNametagSprite(name, {
      bgColor: isLocal ? 'rgba(6, 95, 70, 0.85)' : 'rgba(15, 23, 42, 0.82)'
    });
    this.nametag.position.set(0, 1.55, 0);
    this.group.add(this.nametag);

    this.targetPos = new THREE.Vector3();
    this.targetRotY = 0;
    this.currentAnim = 'idle';

    this._ready = modelFactory.createCharacterAvatar(characterId).then((avatar) => {
      this.avatar = avatar;
      this.group.add(avatar.object);
      avatar.playAnimation(this.currentAnim);
    });
  }

  setImmediateTransform(x, y, z, rotY = 0) {
    this.group.position.set(x, y, z);
    this.group.rotation.y = rotY;
    this.targetPos.set(x, y, z);
    this.targetRotY = rotY;
  }

  applyNetworkState(state) {
    this.targetPos.set(state.x, state.y, state.z);
    this.targetRotY = state.rotY;
    this.setAnimation(state.anim || 'idle');
  }

  setAnimation(anim) {
    this.currentAnim = anim;
    this.avatar?.playAnimation(anim);
  }

  update(dt) {
    if (!this.isLocal) {
      const alpha = 1 - Math.exp(-12 * dt);
      if (this.group.position.distanceTo(this.targetPos) > 8) {
        this.group.position.copy(this.targetPos);
      } else {
        this.group.position.lerp(this.targetPos, alpha);
      }

      let deltaAngle = this.targetRotY - this.group.rotation.y;
      deltaAngle = Math.atan2(Math.sin(deltaAngle), Math.cos(deltaAngle));
      this.group.rotation.y += deltaAngle * alpha;
    }

    this.avatar?.update(dt);
  }

  dispose() {
    this.nametag.material.map?.dispose();
    this.nametag.material.dispose();
  }
}
