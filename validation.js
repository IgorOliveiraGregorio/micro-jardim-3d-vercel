import { SERVER_CONFIG } from './config.js';
import { WORLD_CONFIG, STATIC_OBSTACLES, getTerrainHeight } from './public/data/world.js';
import { getCharacterById, DEFAULT_CHARACTER_ID } from './public/data/characters.js';

export function sanitizePlayerName(rawName) {
  if (typeof rawName !== 'string') {
    return { ok: false, error: 'Nome deve ser uma string.' };
  }
  const cleaned = rawName
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .replace(/\s+/g, ' ');

  if (cleaned.length < SERVER_CONFIG.minNameLength) {
    return {
      ok: false,
      error: `Nome deve ter pelo menos ${SERVER_CONFIG.minNameLength} caracteres.`
    };
  }
  if (cleaned.length > SERVER_CONFIG.maxNameLength) {
    return {
      ok: false,
      error: `Nome deve ter no máximo ${SERVER_CONFIG.maxNameLength} caracteres.`
    };
  }
  return { ok: true, value: cleaned };
}

export function validateJoinPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, error: 'Payload de entrada inválido.' };
  }
  const nameResult = sanitizePlayerName(payload.name);
  if (!nameResult.ok) {
    return nameResult;
  }

  const rawCharId = typeof payload.characterId === 'string' ? payload.characterId : DEFAULT_CHARACTER_ID;
  const character = getCharacterById(rawCharId);
  if (!character) {
    return { ok: false, error: `Personagem desconhecido: "${rawCharId}".` };
  }

  const roomId =
    typeof payload.roomId === 'string' && /^[a-zA-Z0-9_-]{1,32}$/.test(payload.roomId)
      ? payload.roomId
      : WORLD_CONFIG.defaultRoomId;

  return {
    ok: true,
    value: {
      name: nameResult.value,
      characterId: character.id,
      roomId
    }
  };
}

export function validateMovePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, error: 'Payload de movimento deve ser um objeto.' };
  }
  const { x, y, z, rotY, anim } = payload;
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(z) ||
    !Number.isFinite(rotY)
  ) {
    return { ok: false, error: 'Coordenadas e rotação devem ser números finitos.' };
  }
  const animation = typeof anim === 'string' ? anim : 'idle';
  if (!SERVER_CONFIG.validAnimations.has(animation)) {
    return { ok: false, error: `Animação inválida: "${animation}".` };
  }
  return {
    ok: true,
    value: { x, y, z, rotY, anim: animation }
  };
}

export function validatePlayerMovement(currentState, nextMove, nowMs = Date.now()) {
  const payloadCheck = validateMovePayload(nextMove);
  if (!payloadCheck.ok) {
    return { ok: false, reason: 'invalid_payload', error: payloadCheck.error };
  }

  const { x, y, z, rotY, anim } = payloadCheck.value;

  const distFromCenter = Math.hypot(x, z);
  if (distFromCenter > WORLD_CONFIG.radius) {
    return {
      ok: false,
      reason: 'out_of_bounds',
      error: 'Posição fora dos limites do jardim.'
    };
  }

  const expectedGroundY = getTerrainHeight(x, z);
  if (Math.abs(y - expectedGroundY) > SERVER_CONFIG.maxVerticalDeviation) {
    return {
      ok: false,
      reason: 'invalid_altitude',
      error: 'Altitude incompatível com o relevo do jardim.'
    };
  }

  const rawDtSec = (nowMs - (currentState.lastMoveAt ?? nowMs)) / 1000;
  const clampedDt = Math.max(
    SERVER_CONFIG.minMoveDeltaSec,
    Math.min(SERVER_CONFIG.maxMoveDeltaSec, rawDtSec)
  );
  const horizontalDist = Math.hypot(x - currentState.x, z - currentState.z);
  const maxAllowedDist =
    SERVER_CONFIG.maxRunSpeed * clampedDt * SERVER_CONFIG.movementToleranceFactor +
    SERVER_CONFIG.movementJitterAllowance;

  if (horizontalDist > maxAllowedDist) {
    return {
      ok: false,
      reason: 'speed_exceeded',
      error: `Deslocamento acima do permitido (${horizontalDist.toFixed(2)} > ${maxAllowedDist.toFixed(2)}).`
    };
  }

  let resolvedX = x;
  let resolvedZ = z;
  const playerRadius = 0.55;
  for (const obs of STATIC_OBSTACLES) {
    const dx = resolvedX - obs.x;
    const dz = resolvedZ - obs.z;
    const dist = Math.hypot(dx, dz);
    const minDist = obs.radius + playerRadius;
    if (dist < minDist) {
      const safeDist = dist || 0.001;
      resolvedX = obs.x + (dx / safeDist) * minDist;
      resolvedZ = obs.z + (dz / safeDist) * minDist;
    }
  }

  const resolvedY = getTerrainHeight(resolvedX, resolvedZ);

  return {
    ok: true,
    position: {
      x: resolvedX,
      y: resolvedY,
      z: resolvedZ,
      rotY,
      anim
    }
  };
}

export function validateIdPayload(payload, fieldName) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, error: 'Payload inválido.' };
  }
  const value = payload[fieldName];
  if (typeof value !== 'string' || !value.trim() || value.length > 64) {
    return { ok: false, error: `Campo "${fieldName}" inválido.` };
  }
  return { ok: true, value: value.trim() };
}
