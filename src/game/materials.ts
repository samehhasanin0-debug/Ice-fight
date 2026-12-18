import * as THREE from 'three';
import type { ProceduralTextures } from './textures';

export interface MaterialLibrary {
  snowGround: THREE.MeshStandardMaterial;
  snowCap: THREE.MeshStandardMaterial;
  iceLake: THREE.MeshPhysicalMaterial;
  iceCrystal: THREE.MeshPhysicalMaterial;
  bark: THREE.MeshStandardMaterial;
  pineFoliage: THREE.MeshStandardMaterial;
  pineFoliageDark: THREE.MeshStandardMaterial;
  logWall: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  rock: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  furTrim: THREE.MeshStandardMaterial;
  skinMale: THREE.MeshStandardMaterial;
  skinFemale: THREE.MeshStandardMaterial;
  wolfFur: THREE.MeshStandardMaterial;
  wolfLight: THREE.MeshStandardMaterial;
  bearFur: THREE.MeshStandardMaterial;
  crateWood: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  warmRing: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createMaterialLibrary(
  tex: ProceduralTextures,
  isSoftwareGl: boolean
): MaterialLibrary {
  const mats: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const snowGround = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf0f6fc,
      map: tex.snowAlbedo,
      normalMap: tex.snowNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: tex.snowRoughness,
      roughness: 0.88,
      metalness: 0.04,
      envMapIntensity: 0.75,
    })
  );

  const snowCap = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf8fbff,
      normalMap: tex.snowNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.8,
      metalness: 0.04,
    })
  );

  const iceLake = reg(
    new THREE.MeshPhysicalMaterial({
      map: tex.iceLakeAlbedo,
      roughness: 0.12,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.25,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const iceCrystal = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0x9bd6f2,
      roughness: 0.12,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      transparent: isSoftwareGl,
      opacity: isSoftwareGl ? 0.74 : 0.9,
      transmission: isSoftwareGl ? 0 : 0.36,
      ior: 1.31,
      thickness: 0.9,
    })
  );

  const bark = reg(
    new THREE.MeshStandardMaterial({
      color: 0x5c3e28,
      map: tex.barkAlbedo,
      roughness: 0.93,
      metalness: 0.02,
    })
  );

  const pineFoliage = reg(
    new THREE.MeshStandardMaterial({
      color: 0x254b3a,
      roughness: 0.88,
      metalness: 0.02,
    })
  );

  const pineFoliageDark = reg(
    new THREE.MeshStandardMaterial({
      color: 0x183529,
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  const logWall = reg(
    new THREE.MeshStandardMaterial({
      color: 0xc29368,
      map: tex.logWallAlbedo,
      normalMap: tex.logWallNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughness: 0.84,
      metalness: 0.03,
    })
  );

  const timber = reg(
    new THREE.MeshStandardMaterial({
      color: 0x8f5e34,
      roughness: 0.86,
      metalness: 0.04,
    })
  );

  const darkTimber = reg(
    new THREE.MeshStandardMaterial({
      color: 0x4b2f19,
      roughness: 0.9,
      metalness: 0.04,
    })
  );

  const rock = reg(
    new THREE.MeshStandardMaterial({
      color: 0x6b7785,
      map: tex.rockAlbedo,
      normalMap: tex.rockNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.86,
      metalness: 0.12,
    })
  );

  const metal = reg(
    new THREE.MeshStandardMaterial({
      color: 0xb6c2d0,
      roughness: 0.24,
      metalness: 0.92,
      envMapIntensity: 1.2,
    })
  );

  const gold = reg(
    new THREE.MeshStandardMaterial({
      color: 0xe6a825,
      roughness: 0.24,
      metalness: 0.92,
      envMapIntensity: 1.25,
    })
  );

  const leather = reg(
    new THREE.MeshStandardMaterial({
      color: 0x4a3121,
      roughness: 0.68,
      metalness: 0.06,
    })
  );

  const furTrim = reg(
    new THREE.MeshStandardMaterial({
      color: 0xe0d6c6,
      roughness: 0.96,
      metalness: 0.0,
    })
  );

  const skinMale = reg(
    new THREE.MeshStandardMaterial({
      color: 0xd9a886,
      roughness: 0.62,
      metalness: 0.02,
    })
  );

  const skinFemale = reg(
    new THREE.MeshStandardMaterial({
      color: 0xe4b99b,
      roughness: 0.58,
      metalness: 0.02,
    })
  );

  const wolfFur = reg(
    new THREE.MeshStandardMaterial({
      color: 0x6c7480,
      roughness: 0.94,
      metalness: 0.02,
    })
  );

  const wolfLight = reg(
    new THREE.MeshStandardMaterial({
      color: 0xcfd6de,
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  const bearFur = reg(
    new THREE.MeshStandardMaterial({
      color: 0xefece3,
      roughness: 0.94,
      metalness: 0.01,
    })
  );

  const crateWood = reg(
    new THREE.MeshStandardMaterial({
      color: 0x9c6e3b,
      roughness: 0.82,
      metalness: 0.06,
    })
  );

  const contactShadow = reg(
    new THREE.MeshBasicMaterial({
      map: tex.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const warmRing = reg(
    new THREE.MeshBasicMaterial({
      map: tex.warmRingDecal,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );

  return {
    snowGround,
    snowCap,
    iceLake,
    iceCrystal,
    bark,
    pineFoliage,
    pineFoliageDark,
    logWall,
    timber,
    darkTimber,
    rock,
    metal,
    gold,
    leather,
    furTrim,
    skinMale,
    skinFemale,
    wolfFur,
    wolfLight,
    bearFur,
    crateWood,
    contactShadow,
    warmRing,
    dispose: () => {
      mats.forEach((m) => m.dispose());
    },
  };
}
