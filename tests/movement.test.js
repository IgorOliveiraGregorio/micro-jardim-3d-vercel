import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validatePlayerMovement, sanitizePlayerName } from '../validation.js';
import { WORLD_CONFIG, getTerrainHeight } from '../public/data/world.js';

describe('Validação de movimento autoritativa no servidor', () => {
  it('aceita movimento normal dentro da velocidade permitida', () => {
    const startTime = 10000;
    const current = { x: 0, y: getTerrainHeight(0, 0), z: 0, rotY: 0, lastMoveAt: startTime };
    const nextX = 0.6;
    const nextZ = 0.4;
    const res = validatePlayerMovement(
      current,
      { x: nextX, y: getTerrainHeight(nextX, nextZ), z: nextZ, rotY: 0.5, anim: 'walk' },
      startTime + 100
    );

    assert.equal(res.ok, true);
    assert.equal(res.position.anim, 'walk');
    assert.ok(Math.abs(res.position.x - nextX) < 0.001);
  });

  it('rejeita teleporte / speed-hack', () => {
    const startTime = 10000;
    const current = { x: 0, y: 0, z: 0, rotY: 0, lastMoveAt: startTime };
    const res = validatePlayerMovement(
      current,
      { x: 40, y: getTerrainHeight(40, 0), z: 0, rotY: 0, anim: 'run' },
      startTime + 100
    );

    assert.equal(res.ok, false);
    assert.equal(res.reason, 'speed_exceeded');
  });

  it('rejeita posições fora dos limites circulares do jardim', () => {
    const outX = WORLD_CONFIG.radius + 5;
    const current = { x: WORLD_CONFIG.radius - 1, y: 0, z: 0, rotY: 0, lastMoveAt: 1000 };
    const res = validatePlayerMovement(
      current,
      { x: outX, y: getTerrainHeight(outX, 0), z: 0, rotY: 0, anim: 'walk' },
      1200
    );

    assert.equal(res.ok, false);
    assert.equal(res.reason, 'out_of_bounds');
  });

  it('rejeita altitude fraudulenta (voo/clip vertical)', () => {
    const current = { x: 0, y: 0, z: 0, rotY: 0, lastMoveAt: 1000 };
    const res = validatePlayerMovement(
      current,
      { x: 0.2, y: 25, z: 0.2, rotY: 0, anim: 'idle' },
      1100
    );

    assert.equal(res.ok, false);
    assert.equal(res.reason, 'invalid_altitude');
  });

  it('rejeita animação desconhecida e coordenadas não finitas', () => {
    const current = { x: 0, y: 0, z: 0, rotY: 0, lastMoveAt: 1000 };
    const badAnim = validatePlayerMovement(
      current,
      { x: 0, y: 0, z: 0, rotY: 0, anim: 'fly_hack' },
      1100
    );
    assert.equal(badAnim.ok, false);
    assert.equal(badAnim.reason, 'invalid_payload');

    const nanMove = validatePlayerMovement(
      current,
      { x: Number.NaN, y: 0, z: 0, rotY: 0, anim: 'idle' },
      1100
    );
    assert.equal(nanMove.ok, false);
  });

  it('sanitiza nomes removendo tags HTML e rejeitando nomes curtos', () => {
    const ok = sanitizePlayerName('  <b>Inseto</b>  ');
    assert.equal(ok.ok, true);
    assert.equal(ok.value, 'bInseto/b');

    const tooShort = sanitizePlayerName('a');
    assert.equal(tooShort.ok, false);
  });
});
