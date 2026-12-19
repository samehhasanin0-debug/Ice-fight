export const WORLD_PLAY_RADIUS = 84;
export const MAINLAND_SHORE_RADIUS = 86;
export const WORLD_MAP_LIMIT = 185;
export const WORLD_VISUAL_RADIUS = 260;
export const OCEAN_LEVEL = -1.15;

export interface FlatPlot {
  x: number;
  z: number;
  radius: number;
}

export interface IslandDef {
  id: string;
  nameAr: string;
  nameEn: string;
  x: number;
  z: number;
  radius: number;
  plotRadius: number;
  dockAngle: number; // angle (radians) facing mainland for easy boat landing
  bannerColor: number;
  rivalNameAr: string;
  rivalNameEn: string;
  rivalGender: 'male' | 'female';
}

export const HOME_PLOT: FlatPlot = { x: 0, z: 0, radius: 8.5 };

export const ICE_LAKE_SPOT: FlatPlot = { x: -24, z: 5, radius: 8.8 };

// Spaciously distributed mainland rival shelter sites (zero crowding!)
export const RIVAL_PLOTS: FlatPlot[] = [
  { x: 42, z: -32, radius: 7.2 },
  { x: -44, z: -34, radius: 7.2 },
  { x: 46, z: 36, radius: 7.2 },
  { x: -40, z: 42, radius: 7.2 },
];

// Mainland harbor dock facing the eastern channel
export const MAINLAND_DOCK = {
  angle: -0.08,
  shoreX: Math.cos(-0.08) * 78,
  shoreZ: Math.sin(-0.08) * 78,
  endX: Math.cos(-0.08) * 91.5,
  endZ: Math.sin(-0.08) * 91.5,
  boatSpawnX: Math.cos(-0.08) * 94.5,
  boatSpawnZ: Math.sin(-0.08) * 94.5,
};

// Outer arctic islands reachable by boat across open ocean water
export const OUTER_ISLANDS: IslandDef[] = [
  {
    id: 'east_isle',
    nameAr: 'جزيرة الجليد الشرقية',
    nameEn: 'East Ice Island',
    x: 138,
    z: -12,
    radius: 26,
    plotRadius: 7.2,
    dockAngle: Math.PI, // faces west back toward mainland dock
    bannerColor: 0x0284c7,
    rivalNameAr: 'سلطان الجليد',
    rivalNameEn: 'Frost Sultan',
    rivalGender: 'male',
  },
  {
    id: 'north_isle',
    nameAr: 'جزيرة الصقيع الشمالية',
    nameEn: 'North Frost Island',
    x: -78,
    z: -124,
    radius: 25,
    plotRadius: 7.2,
    dockAngle: Math.atan2(124, 78), // faces southeast toward mainland
    bannerColor: 0x7c3aed,
    rivalNameAr: 'ليلى الصقيع',
    rivalNameEn: 'Layla Frost',
    rivalGender: 'female',
  },
  {
    id: 'south_isle',
    nameAr: 'جزيرة الكنز الجنوبية',
    nameEn: 'South Treasure Island',
    x: -72,
    z: 128,
    radius: 27,
    plotRadius: 7.4,
    dockAngle: Math.atan2(-128, 72), // faces northeast toward mainland
    bannerColor: 0xb91c1c,
    rivalNameAr: 'قائد القطب',
    rivalNameEn: 'Polar Chief',
    rivalGender: 'male',
  },
];

const ALL_MAINLAND_PLOTS: FlatPlot[] = [HOME_PLOT, ...RIVAL_PLOTS];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic heightfield for the expanded arctic archipelago:
 * - Spacious mainland island (r ~86m) sloping gently into deep ocean
 * - 3 reachable outer islands rising naturally out of the ocean water
 * - Flat shelter plots so cabins, walls, and docks sit completely flush
 */
export function groundHeightAt(x: number, z: number): number {
  const oceanFloor = -3.1;

  // Base undulating snow drift noise
  const wave =
    Math.sin(x * 0.042) * Math.cos(z * 0.039) * 1.15 +
    Math.sin(x * 0.1 + z * 0.08) * 0.34 +
    Math.cos(z * 0.14 - x * 0.05) * 0.18;

  // Mainland elevation
  const dist = Math.hypot(x, z);
  const shoreWobble = Math.sin(Math.atan2(z, x) * 5) * 2.2 + Math.cos(Math.atan2(z, x) * 3) * 1.8;
  const effectiveMainR = MAINLAND_SHORE_RADIUS + shoreWobble;
  let mainH = oceanFloor;
  if (dist < effectiveMainR + 14) {
    const landMask = 1 - smoothstep(effectiveMainR - 11, effectiveMainR + 10, dist);
    mainH = oceanFloor + (wave + 0.65 - oceanFloor) * landMask;

    // Gentle snow-covered hill ridges in non-plot zones for visual depth
    const hillMask = smoothstep(14, 38, dist) * (1 - smoothstep(66, effectiveMainR - 6, dist));
    mainH += Math.max(0, Math.sin(x * 0.065 - 0.8) * Math.cos(z * 0.07 + 0.4)) * 2.1 * hillMask;

    // Flatten home & mainland rival plots flush to ~0.0
    for (let i = 0; i < ALL_MAINLAND_PLOTS.length; i++) {
      const p = ALL_MAINLAND_PLOTS[i];
      const pd = Math.hypot(x - p.x, z - p.z);
      if (pd < p.radius + 6.5) {
        const blend = smoothstep(p.radius, p.radius + 6.5, pd);
        mainH *= blend;
      }
    }

    // Depress frozen ice lake basin on the mainland
    const ld = Math.hypot(x - ICE_LAKE_SPOT.x, z - ICE_LAKE_SPOT.z);
    if (ld < ICE_LAKE_SPOT.radius + 5.2) {
      const blend = smoothstep(ICE_LAKE_SPOT.radius, ICE_LAKE_SPOT.radius + 5.2, ld);
      mainH = -0.22 * (1 - blend) + mainH * blend;
    }

    // Smooth gentle harbor approach ramp toward the wooden dock
    const dd = Math.hypot(x - MAINLAND_DOCK.shoreX, z - MAINLAND_DOCK.shoreZ);
    if (dd < 11) {
      const blend = smoothstep(3.5, 11, dd);
      mainH = -0.15 * (1 - blend) + mainH * blend;
    }
  }

  // Combine mainland with outer arctic islands
  let finalH = mainH;
  for (let i = 0; i < OUTER_ISLANDS.length; i++) {
    const isl = OUTER_ISLANDS[i];
    const idist = Math.hypot(x - isl.x, z - isl.z);
    if (idist < isl.radius + 14) {
      const wobble = Math.sin(Math.atan2(z - isl.z, x - isl.x) * 4 + i) * 1.9;
      const effR = isl.radius + wobble;
      const mask = 1 - smoothstep(effR - 8, effR + 9, idist);
      let islH = oceanFloor + (wave * 0.9 + 0.8 - oceanFloor) * mask;

      // Flatten island rival fortress plot cleanly
      if (idist < isl.plotRadius + 6.0) {
        const blend = smoothstep(isl.plotRadius, isl.plotRadius + 6.0, idist);
        islH = 0.08 * (1 - blend) + islH * blend;
      }

      // Smooth dock ramp facing mainland
      const dX = isl.x + Math.cos(isl.dockAngle) * (isl.radius - 4);
      const dZ = isl.z + Math.sin(isl.dockAngle) * (isl.radius - 4);
      const dDist = Math.hypot(x - dX, z - dZ);
      if (dDist < 9) {
        const blend = smoothstep(3, 9, dDist);
        islH = -0.1 * (1 - blend) + islH * blend;
      }

      if (islH > finalH) finalH = islH;
    }
  }

  return finalH;
}

export function isOnWalkableLand(x: number, z: number): boolean {
  return groundHeightAt(x, z) > OCEAN_LEVEL + 0.14;
}

export function isSailableWater(x: number, z: number): boolean {
  return groundHeightAt(x, z) <= OCEAN_LEVEL + 0.04;
}

export function getRegionAt(x: number, z: number): string {
  const md = Math.hypot(x, z);
  if (md < MAINLAND_SHORE_RADIUS + 2 && isOnWalkableLand(x, z)) return 'mainland';
  for (const isl of OUTER_ISLANDS) {
    if (Math.hypot(x - isl.x, z - isl.z) < isl.radius + 3 && isOnWalkableLand(x, z)) {
      return isl.id;
    }
  }
  return 'ocean';
}

export function findNearestLandSpot(x: number, z: number): { x: number; z: number } | null {
  for (let r = 2; r <= 14; r += 1.5) {
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const tx = x + Math.cos(ang) * r;
      const tz = z + Math.sin(ang) * r;
      if (groundHeightAt(tx, tz) > OCEAN_LEVEL + 0.45) {
        return { x: tx, z: tz };
      }
    }
  }
  return null;
}

export function getIslandDockEnd(isl: IslandDef): { x: number; z: number } {
  return {
    x: isl.x + Math.cos(isl.dockAngle) * (isl.radius + 5.5),
    z: isl.z + Math.sin(isl.dockAngle) * (isl.radius + 5.5),
  };
}
