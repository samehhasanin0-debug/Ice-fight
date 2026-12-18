export const WORLD_PLAY_RADIUS = 54;
export const WORLD_VISUAL_RADIUS = 135;

export interface FlatPlot {
  x: number;
  z: number;
  radius: number;
}

export const HOME_PLOT: FlatPlot = { x: 0, z: 0, radius: 7.5 };

export const ICE_LAKE_SPOT: FlatPlot = { x: -16, z: 1.5, radius: 7.6 };

// Pre-defined valley rival shelter sites around the central clearing
export const RIVAL_PLOTS: FlatPlot[] = [
  { x: 26, z: -18, radius: 6.5 },
  { x: -27, z: -20, radius: 6.5 },
  { x: 28, z: 22, radius: 6.5 },
  { x: -25, z: 24, radius: 6.5 },
];

const ALL_PLOTS: FlatPlot[] = [HOME_PLOT, ...RIVAL_PLOTS];

/**
 * Smooth deterministic heightfield for the arctic valley.
 * Keeps shelter plots flat so cabins, walls, and fires sit flush with zero gaps.
 */
export function groundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);

  // Gentle rolling snow drifts
  let h =
    Math.sin(x * 0.055) * Math.cos(z * 0.05) * 1.15 +
    Math.sin(x * 0.13 + z * 0.09) * 0.32 +
    Math.cos(z * 0.18 - x * 0.04) * 0.18;

  // Natural perimeter mountain basin rise beyond playable zone
  if (dist > WORLD_PLAY_RADIUS - 3) {
    const t = (dist - (WORLD_PLAY_RADIUS - 3)) / 38;
    const ridge = t * t * 18;
    const peaks =
      Math.max(0, Math.sin(Math.atan2(z, x) * 7 + dist * 0.08)) * t * 9.5 +
      Math.max(0, Math.cos(Math.atan2(z, x) * 11 - dist * 0.05)) * t * 6.0;
    h += ridge + peaks;
  }

  // Smoothly flatten shelter plots to ~0.0 height for realistic cabin placement
  for (let i = 0; i < ALL_PLOTS.length; i++) {
    const p = ALL_PLOTS[i];
    const pd = Math.hypot(x - p.x, z - p.z);
    if (pd < p.radius + 5.5) {
      const blend = Math.max(0, Math.min(1, (pd - p.radius) / 5.5));
      const smooth = blend * blend * (3 - 2 * blend);
      h *= smooth;
    }
  }

  // Gently depress and level a basin for the reflective frozen ice lake
  const ld = Math.hypot(x - ICE_LAKE_SPOT.x, z - ICE_LAKE_SPOT.z);
  if (ld < ICE_LAKE_SPOT.radius + 4.8) {
    const blend = Math.max(0, Math.min(1, (ld - ICE_LAKE_SPOT.radius) / 4.8));
    const smooth = blend * blend * (3 - 2 * blend);
    const basinFloor = -0.18;
    h = basinFloor * (1 - smooth) + h * smooth;
  }

  return h;
}
