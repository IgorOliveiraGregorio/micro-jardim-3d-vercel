export const SERVER_CONFIG = Object.freeze({
  port: Number(process.env.PORT) || 3000,
  tickRateHz: 20,
  maxWalkSpeed: 7.5,
  maxRunSpeed: 12.5,
  movementToleranceFactor: 1.35,
  movementJitterAllowance: 1.25,
  maxMoveDeltaSec: 0.6,
  minMoveDeltaSec: 0.016,
  maxNameLength: 20,
  minNameLength: 2,
  validAnimations: new Set(['idle', 'walk', 'run', 'interact']),
  maxVerticalDeviation: 3.5,
  maxRateLimitEventsPerSec: 60
});
