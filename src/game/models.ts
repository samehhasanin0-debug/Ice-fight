import * as THREE from 'three';
import type { MaterialLibrary } from './materials';
import { OUTFIT_CATALOG, type CharacterAppearance, type FaceShapeId, type Gender, type ToolId } from './types';

export interface HumanRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  tools: Record<ToolId, THREE.Group>;
  setTool: (tool: ToolId) => void;
  setOutfit: (outfitId: string, gender: Gender) => void;
  setAppearance: (appearance: CharacterAppearance, activeOutfit?: string) => void;
  flashMaterials: THREE.MeshStandardMaterial[];
  parkaMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  bootMat: THREE.MeshStandardMaterial;
  skull: THREE.Mesh;
}

export interface ShelterRig {
  root: THREE.Group;
  stageGroups: THREE.Group[];
  bannerMat: THREE.MeshStandardMaterial;
  bannerCloth: THREE.Mesh;
  flameGroup: THREE.Group;
  warmRing: THREE.Mesh;
  fireLight: THREE.PointLight | null;
  applyStage: (stage: number) => void;
}

export interface TurretRig {
  root: THREE.Group;
  headPivot: THREE.Group;
  muzzleFlash: THREE.Mesh;
}

export interface DestructibleWallRig {
  root: THREE.Group;
  segments: THREE.Group[];
  applyHealthRatio: (ratio: number) => void;
}

export interface AnimalRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  legs: THREE.Group[];
  tail: THREE.Mesh | null;
  flashMaterials: THREE.MeshStandardMaterial[];
}

function makeContactShadow(mats: MaterialLibrary, radius: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mats.contactShadow);
  mesh.position.y = 0.03;
  return mesh;
}

export function createToolMesh(tool: ToolId, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  if (tool === 'smg' || tool === 'rifle' || tool === 'lmg') {
    const gunmetal = new THREE.MeshStandardMaterial({
      color: tool === 'lmg' ? 0x1e293b : 0x2a313b,
      roughness: 0.34,
      metalness: 0.82,
    });
    const accent = new THREE.MeshStandardMaterial({
      color: tool === 'lmg' ? 0x38bdf8 : tool === 'rifle' ? 0xf59e0b : 0x94a3b8,
      roughness: 0.3,
      metalness: 0.72,
    });

    const len = tool === 'smg' ? 0.56 : tool === 'rifle' ? 0.92 : 1.08;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, len), gunmetal);
    body.position.set(0, 0.04, len * 0.35);
    body.castShadow = true;
    g.add(body);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(tool === 'lmg' ? 0.034 : 0.022, tool === 'lmg' ? 0.034 : 0.022, tool === 'smg' ? 0.22 : 0.44, 8),
      mats.metal
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.055, len * 0.85 + 0.08);
    g.add(barrel);

    // Magazine / Ammo drum
    if (tool === 'lmg') {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 10), accent);
      drum.rotation.z = Math.PI / 2;
      drum.position.set(0, -0.09, len * 0.42);
      g.add(drum);
    } else {
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.09), gunmetal);
      mag.position.set(0, -0.1, len * 0.42);
      mag.rotation.x = 0.2;
      g.add(mag);
    }

    // Optic / scope accent rail
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.22), accent);
    optic.position.set(0, 0.14, len * 0.3);
    g.add(optic);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.08), mats.leather);
    grip.position.set(0, -0.09, 0.12);
    grip.rotation.x = -0.25;
    g.add(grip);

    return g;
  }

  // Melee / Gather tools
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.036, 0.85, 8),
    mats.timber
  );
  handle.position.y = 0.25;
  handle.rotation.x = Math.PI / 2;
  handle.position.z = 0.32;
  handle.castShadow = true;
  g.add(handle);

  if (tool === 'axe') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.22), mats.metal);
    blade.position.set(0, 0.04, 0.64);
    blade.castShadow = true;
    g.add(blade);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.31, 0.06), mats.snowCap);
    edge.position.set(0, 0.04, 0.74);
    g.add(edge);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 8), mats.leather);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0, 0.62);
    g.add(collar);
  } else if (tool === 'pickaxe') {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.09), mats.metal);
    head.position.set(0, 0.02, 0.68);
    head.rotation.y = Math.PI / 2;
    head.castShadow = true;
    g.add(head);
    const tipA = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.2, 6), mats.metal);
    tipA.position.set(0, 0.29, 0.68);
    g.add(tipA);
    const tipB = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.2, 6), mats.metal);
    tipB.rotation.z = Math.PI;
    tipB.position.set(0, -0.26, 0.68);
    g.add(tipB);
  } else if (tool === 'spear') {
    handle.scale.set(0.85, 1.85, 0.85);
    handle.position.z = 0.45;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.38, 6), mats.metal);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0, 1.32);
    tip.castShadow = true;
    g.add(tip);
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.09, 8), mats.gold);
    guard.rotation.x = Math.PI / 2;
    guard.position.set(0, 0, 1.12);
    g.add(guard);
  } else {
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 0.16), mats.metal);
    block.position.set(0, 0.02, 0.66);
    block.castShadow = true;
    g.add(block);
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.14, 8), mats.leather);
    strap.rotation.x = Math.PI / 2;
    strap.position.set(0, 0, 0.56);
    g.add(strap);
  }
  return g;
}

export function buildHumanCharacter(
  mats: MaterialLibrary,
  gender: Gender,
  parkaColorHex?: number,
  isRival = false
): HumanRig {
  const root = new THREE.Group();
  root.add(makeContactShadow(mats, 0.72));

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const primaryColor =
    parkaColorHex ??
    (gender === 'male' ? (isRival ? 0x9b2c2c : 0x1e3f5a) : isRival ? 0x6b21a8 : 0x0f766e);
  const pantsColor = gender === 'male' ? 0x262d36 : 0x2c3440;
  const hairColor = gender === 'male' ? 0x2a1e17 : 0x3b2618;

  const parkaMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    roughness: 0.78,
    metalness: 0.04,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: pantsColor,
    roughness: 0.86,
    metalness: 0.02,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xd9cfc0,
    roughness: 0.96,
    metalness: 0.0,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    roughness: 0.88,
    metalness: 0.04,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x4a311f,
    roughness: 0.82,
    metalness: 0.08,
  });
  const skinMat = gender === 'male' ? mats.skinMale : mats.skinFemale;
  const flashMaterials = [parkaMat, pantsMat];

  const shoulderWidth = gender === 'male' ? 0.34 : 0.28;
  const torsoWidth = gender === 'male' ? 0.56 : 0.46;
  const torsoDepth = gender === 'male' ? 0.32 : 0.28;

  const buildLeg = (side: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * (gender === 'male' ? 0.14 : 0.12), 0.78, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.46, 10), pantsMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(thigh);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.082, 0.32, 10), bootMat);
    calf.position.y = -0.56;
    calf.castShadow = true;
    leg.add(calf);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.102, 0.08, 10), trimMat);
    cuff.position.y = -0.43;
    leg.add(cuff);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.29), bootMat);
    foot.position.set(0, -0.725, 0.06);
    foot.castShadow = true;
    leg.add(foot);

    return leg;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(torsoWidth * 0.46, torsoWidth * 0.52, 0.22, 12),
    parkaMat
  );
  pelvis.position.y = 0.84;
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  const hemFur = new THREE.Mesh(
    new THREE.TorusGeometry(torsoWidth * 0.5, 0.045, 8, 16),
    trimMat
  );
  hemFur.rotation.x = Math.PI / 2;
  hemFur.position.y = 0.75;
  bodyPivot.add(hemFur);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoWidth, 0.62, torsoDepth), parkaMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.66, 0.03), mats.metal);
  zip.position.set(0, 1.12, torsoDepth * 0.5 + 0.01);
  bodyPivot.add(zip);

  const belt = new THREE.Mesh(
    new THREE.BoxGeometry(torsoWidth + 0.04, 0.09, torsoDepth + 0.04),
    mats.leather
  );
  belt.position.y = 0.94;
  bodyPivot.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.04), mats.gold);
  buckle.position.set(0, 0.94, torsoDepth * 0.5 + 0.025);
  bodyPivot.add(buckle);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.075, 10, 18), trimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.5, 0.01);
  collar.castShadow = true;
  bodyPivot.add(collar);

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.2), mats.leather);
  pack.position.set(0, 1.2, -torsoDepth * 0.5 - 0.1);
  pack.castShadow = true;
  bodyPivot.add(pack);

  const bedroll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.44, 10),
    new THREE.MeshStandardMaterial({
      color: isRival ? 0x52525b : 0xb45309,
      roughness: 0.9,
      metalness: 0.0,
    })
  );
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 1.46, -torsoDepth * 0.5 - 0.11);
  bedroll.castShadow = true;
  bodyPivot.add(bedroll);

  const head = new THREE.Group();
  head.position.set(0, 1.72, 0.02);
  bodyPivot.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), skinMat);
  skull.scale.set(0.94, 1.05, 0.98);
  skull.castShadow = true;
  head.add(skull);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.2 });
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeMat);
  leftEye.position.set(-0.07, 0.03, 0.185);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.07;
  head.add(leftEye, rightEye);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.07, 6), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.02, 0.21);
  head.add(nose);

  const hood = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    parkaMat
  );
  hood.rotation.x = -0.35;
  hood.position.set(0, 0.03, -0.03);
  hood.castShadow = true;
  head.add(hood);

  const hoodRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.215, 0.042, 8, 16, Math.PI * 1.15),
    trimMat
  );
  hoodRim.rotation.z = -Math.PI * 0.075;
  hoodRim.position.set(0, 0.05, 0.11);
  head.add(hoodRim);

  if (gender === 'male') {
    const beard = new THREE.Mesh(
      new THREE.SphereGeometry(0.165, 12, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
      hairMat
    );
    beard.scale.set(0.95, 0.85, 0.92);
    beard.position.set(0, -0.055, 0.04);
    head.add(beard);
  } else {
    const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.03, 0.46, 8), hairMat);
    braid.position.set(-0.18, -0.18, 0.06);
    braid.rotation.z = 0.18;
    head.add(braid);
    const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.08), hairMat);
    bangs.position.set(0, 0.13, 0.15);
    head.add(bangs);
  }

  const buildArm = (side: number): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * shoulderWidth, 1.4, 0);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.082, 0.36, 10), parkaMat);
    upper.position.y = -0.16;
    upper.castShadow = true;
    arm.add(upper);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.072, 0.28, 10), parkaMat);
    forearm.position.set(0, -0.42, 0.04);
    forearm.rotation.x = -0.25;
    forearm.castShadow = true;
    arm.add(forearm);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mats.leather);
    glove.position.set(0, -0.56, 0.09);
    arm.add(glove);

    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  bodyPivot.add(leftArm, rightArm);

  const handAnchor = new THREE.Group();
  handAnchor.position.set(0, -0.55, 0.14);
  rightArm.add(handAnchor);

  const tools: Record<ToolId, THREE.Group> = {
    axe: createToolMesh('axe', mats),
    pickaxe: createToolMesh('pickaxe', mats),
    spear: createToolMesh('spear', mats),
    hammer: createToolMesh('hammer', mats),
    smg: createToolMesh('smg', mats),
    rifle: createToolMesh('rifle', mats),
    lmg: createToolMesh('lmg', mats),
  };

  (Object.keys(tools) as ToolId[]).forEach((k) => {
    tools[k].visible = k === 'axe';
    handAnchor.add(tools[k]);
  });

  const setTool = (tool: ToolId) => {
    (Object.keys(tools) as ToolId[]).forEach((k) => {
      tools[k].visible = k === tool;
    });
  };

  const setOutfit = (outfitId: string, g: Gender) => {
    const spec = OUTFIT_CATALOG.find((o) => o.id === outfitId);
    if (!spec || spec.id === 'default') {
      parkaMat.color.setHex(g === 'male' ? 0x1e3f5a : 0x0f766e);
      pantsMat.color.setHex(g === 'male' ? 0x262d36 : 0x2c3440);
      trimMat.color.setHex(0xd9cfc0);
      return;
    }
    parkaMat.color.setHex(spec.parkaColor);
    pantsMat.color.setHex(spec.pantsColor);
    trimMat.color.setHex(spec.trimColor);
  };

  const FACE_SCALES: Record<FaceShapeId, [number, number, number]> = {
    oval: [0.94, 1.07, 0.98],
    square: [1.06, 0.96, 1.0],
    round: [1.06, 1.02, 1.06],
    sharp: [0.88, 1.12, 0.94],
  };

  const setAppearance = (appearance: CharacterAppearance, activeOutfit = 'default') => {
    hairMat.color.set(appearance.hairColor);
    bootMat.color.set(appearance.bootColor);
    const [sx, sy, sz] = FACE_SCALES[appearance.faceShape] ?? FACE_SCALES.oval;
    skull.scale.set(sx, sy, sz);
    if (!activeOutfit || activeOutfit === 'default') {
      parkaMat.color.set(appearance.jacketColor);
    }
  };

  return {
    root,
    bodyPivot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    tools,
    setTool,
    setOutfit,
    setAppearance,
    flashMaterials,
    parkaMat,
    pantsMat,
    trimMat,
    hairMat,
    bootMat,
    skull,
  };
}

/**
 * Automated Machine-Gun Defense Turret Tower.
 */
export function buildMachineGunTurret(mats: MaterialLibrary): TurretRig {
  const root = new THREE.Group();
  root.add(makeContactShadow(mats, 1.35));

  // Four angled heavy timber legs
  const legPos: [number, number][] = [
    [-0.75, -0.75],
    [0.75, -0.75],
    [-0.75, 0.75],
    [0.75, 0.75],
  ];
  legPos.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.0, 7), mats.darkTimber);
    leg.position.set(lx * 0.85, 1.48, lz * 0.85);
    leg.castShadow = true;
    root.add(leg);
  });

  // Cross-braced platform deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.24, 2.05), mats.timber);
  deck.position.y = 2.95;
  deck.castShadow = true;
  root.add(deck);

  // Armored sandbag/steel parapet rim
  const rim = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, 2.1), mats.rock);
  rim.position.y = 3.22;
  rim.castShadow = true;
  rim.receiveShadow = true;
  root.add(rim);

  // Rotating turret gun head
  const headPivot = new THREE.Group();
  headPivot.position.y = 3.65;
  root.add(headPivot);

  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x26323f,
    roughness: 0.35,
    metalness: 0.85,
  });
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.56, 1.05), housingMat);
  housing.castShadow = true;
  headPivot.add(housing);

  const shield = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.12), mats.gold);
  shield.position.set(0, 0.05, 0.52);
  shield.castShadow = true;
  headPivot.add(shield);

  // Twin rotating machine-gun barrels
  const barrelL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 1.35, 8), mats.metal);
  barrelL.rotation.x = Math.PI / 2;
  barrelL.position.set(-0.2, 0.04, 1.08);
  barrelL.castShadow = true;
  const barrelR = barrelL.clone();
  barrelR.position.x = 0.2;
  headPivot.add(barrelL, barrelR);

  // Sensor beacon cap
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b })
  );
  beacon.position.set(0, 0.42, -0.1);
  headPivot.add(beacon);

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  muzzleFlash.position.set(0, 0.04, 1.85);
  muzzleFlash.visible = false;
  headPivot.add(muzzleFlash);

  return { root, headPivot, muzzleFlash };
}

/**
 * Destructible Defensive Wall Ring surrounding the home shelter.
 * Predators attack this wall first before reaching the player inside.
 */
export function buildDestructibleWallRing(mats: MaterialLibrary): DestructibleWallRig {
  const root = new THREE.Group();
  const segments: THREE.Group[] = [];
  const radius = 7.4;
  const count = 12;

  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    // Leave clean front entrance gate at +Z
    if (Math.sin(ang) > 0.85 && Math.abs(Math.cos(ang)) < 0.55) continue;

    const seg = new THREE.Group();
    const x = Math.cos(ang) * radius;
    const z = Math.sin(ang) * radius;
    seg.position.set(x, 0, z);
    seg.rotation.y = -ang + Math.PI / 2;

    // 4 heavy sharpened timber palisade stakes per segment
    for (let s = -1.5; s <= 1.5; s += 1) {
      const log = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.24, 2.05, 7),
        mats.logWall
      );
      log.position.set(s * 0.72, 1.0, 0);
      log.castShadow = true;
      log.receiveShadow = true;
      seg.add(log);

      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.42, 7),
        mats.darkTimber
      );
      spike.position.set(s * 0.72, 2.22, 0);
      seg.add(spike);
    }

    // Iron cross-bar
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.16, 0.22), mats.metal);
    bar.position.set(0, 1.18, 0.2);
    seg.add(bar);

    root.add(seg);
    segments.push(seg);
  }

  const applyHealthRatio = (ratio: number) => {
    const clamped = Math.max(0, Math.min(1, ratio));
    const visibleCount = Math.ceil(clamped * segments.length);
    segments.forEach((seg, idx) => {
      seg.visible = idx < visibleCount;
      // Slightly lean damaged segments
      const dmgLean = clamped < 0.5 ? (1 - clamped * 2) * 0.14 : 0;
      seg.rotation.z = dmgLean * (idx % 2 === 0 ? 1 : -1);
    });
  };

  return { root, segments, applyHealthRatio };
}

export function buildShelterStructure(
  mats: MaterialLibrary,
  bannerColorHex: number,
  withPointLight = true
): ShelterRig {
  const root = new THREE.Group();
  root.add(makeContactShadow(mats, 4.4));

  const stageGroups: THREE.Group[] = [];
  for (let i = 0; i <= 5; i++) {
    const sg = new THREE.Group();
    stageGroups.push(sg);
    root.add(sg);
  }

  const stakePositions = [
    [-2.8, -2.5],
    [2.8, -2.5],
    [-2.8, 2.5],
    [2.8, 2.5],
  ];
  stakePositions.forEach(([sx, sz]) => {
    const stake = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.09, 0.85, 6),
      mats.darkTimber
    );
    stake.position.set(sx, 0.42, sz);
    stake.castShadow = true;
    stageGroups[0].add(stake);

    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.18), mats.gold);
    tip.position.set(sx, 0.86, sz);
    stageGroups[0].add(tip);
  });

  const outlineMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.48,
  });
  const ropeFront = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.05, 0.05), outlineMat);
  ropeFront.position.set(0, 0.25, 2.5);
  const ropeBack = ropeFront.clone();
  ropeBack.position.z = -2.5;
  const ropeLeft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 5.0), outlineMat);
  ropeLeft.position.set(-2.8, 0.25, 0);
  const ropeRight = ropeLeft.clone();
  ropeRight.position.x = 2.8;
  stageGroups[0].add(ropeFront, ropeBack, ropeLeft, ropeRight);

  const footing = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.32, 4.8), mats.rock);
  footing.position.y = 0.16;
  footing.castShadow = true;
  footing.receiveShadow = true;
  stageGroups[1].add(footing);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.16, 4.5), mats.timber);
  deck.position.y = 0.38;
  deck.receiveShadow = true;
  stageGroups[1].add(deck);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(4.9, 2.25, 0.32), mats.logWall);
  backWall.position.set(0, 1.58, -2.05);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  stageGroups[2].add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.25, 4.35), mats.logWall);
  leftWall.position.set(-2.3, 1.58, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  stageGroups[2].add(leftWall);

  const rightWall = leftWall.clone();
  rightWall.position.x = 2.3;
  stageGroups[2].add(rightWall);

  const frontL = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.25, 0.32), mats.logWall);
  frontL.position.set(-1.62, 1.58, 2.05);
  frontL.castShadow = true;
  stageGroups[2].add(frontL);

  const frontR = frontL.clone();
  frontR.position.x = 1.62;
  stageGroups[2].add(frontR);

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 0.36), mats.darkTimber);
  lintel.position.set(0, 2.43, 2.05);
  stageGroups[2].add(lintel);

  const windowGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.65, 0.85),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
  );
  windowGlow.position.set(-2.3, 1.72, 0.15);
  const windowGlowR = windowGlow.clone();
  windowGlowR.position.x = 2.3;
  stageGroups[2].add(windowGlow, windowGlowR);

  const cornerPts = [
    [-2.35, -2.08],
    [2.35, -2.08],
    [-2.35, 2.08],
    [2.35, 2.08],
  ];
  cornerPts.forEach(([cx, cz]) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 2.42, 8), mats.darkTimber);
    col.position.set(cx, 1.6, cz);
    col.castShadow = true;
    stageGroups[2].add(col);
  });

  const roofSlopeGeo = new THREE.BoxGeometry(3.45, 0.24, 5.2);
  const roofL = new THREE.Mesh(roofSlopeGeo, mats.darkTimber);
  roofL.position.set(-1.38, 3.3, 0);
  roofL.rotation.z = 0.54;
  roofL.castShadow = true;
  roofL.receiveShadow = true;
  stageGroups[3].add(roofL);

  const roofR = new THREE.Mesh(roofSlopeGeo, mats.darkTimber);
  roofR.position.set(1.38, 3.3, 0);
  roofR.rotation.z = -0.54;
  roofR.castShadow = true;
  roofR.receiveShadow = true;
  stageGroups[3].add(roofR);

  const snowSlopeGeo = new THREE.BoxGeometry(3.38, 0.18, 5.05);
  const snowL = new THREE.Mesh(snowSlopeGeo, mats.snowCap);
  snowL.position.set(-1.32, 3.48, 0);
  snowL.rotation.z = 0.54;
  snowL.castShadow = true;
  snowL.receiveShadow = true;
  const snowR = new THREE.Mesh(snowSlopeGeo, mats.snowCap);
  snowR.position.set(1.32, 3.48, 0);
  snowR.rotation.z = -0.54;
  snowR.castShadow = true;
  snowR.receiveShadow = true;
  stageGroups[3].add(snowL, snowR);

  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 5.35, 8), mats.timber);
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(0, 4.18, 0);
  stageGroups[3].add(ridge);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.2, 0.75), mats.rock);
  chimney.position.set(1.35, 3.85, -1.05);
  chimney.castShadow = true;
  stageGroups[3].add(chimney);

  const fireOffsetZ = 3.95;
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), mats.rock);
    stone.position.set(Math.cos(ang) * 0.65, 0.14, fireOffsetZ + Math.sin(ang) * 0.65);
    stone.scale.set(1.1, 0.7, 1.0);
    stageGroups[4].add(stone);
  }
  const logA = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.9, 6), mats.darkTimber);
  logA.rotation.z = Math.PI / 2;
  logA.rotation.y = 0.4;
  logA.position.set(0, 0.16, fireOffsetZ);
  const logB = logA.clone();
  logB.rotation.y = -0.7;
  stageGroups[4].add(logA, logB);

  const flameGroup = new THREE.Group();
  flameGroup.position.set(0, 0.25, fireOffsetZ);
  const f1 = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.85, 7),
    new THREE.MeshBasicMaterial({ color: 0xf97316 })
  );
  f1.position.y = 0.4;
  const f2 = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.6, 6),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  f2.position.y = 0.3;
  flameGroup.add(f1, f2);
  stageGroups[4].add(flameGroup);

  const warmRingGeo = new THREE.PlaneGeometry(15.0, 15.0);
  warmRingGeo.rotateX(-Math.PI / 2);
  const warmRing = new THREE.Mesh(warmRingGeo, mats.warmRing);
  warmRing.position.set(0, 0.05, 1.1);
  stageGroups[4].add(warmRing);

  let fireLight: THREE.PointLight | null = null;
  if (withPointLight) {
    fireLight = new THREE.PointLight(0xff9b3d, 6.5, 18, 1.5);
    fireLight.position.set(0, 1.8, fireOffsetZ);
    stageGroups[4].add(fireLight);
  }

  const palisadeRadius = 4.6;
  const stakesCount = 16;
  for (let i = 0; i < stakesCount; i++) {
    const ang = (i / stakesCount) * Math.PI * 2;
    if (Math.abs(Math.sin(ang) - 1) < 0.28 && Math.abs(Math.cos(ang)) < 0.55) continue;
    const pStake = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.14, 1.65, 6),
      mats.timber
    );
    pStake.position.set(Math.cos(ang) * palisadeRadius, 0.82, Math.sin(ang) * palisadeRadius);
    pStake.castShadow = true;
    stageGroups[5].add(pStake);
  }

  const mastGroup = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 5.2, 8), mats.darkTimber);
  pole.position.set(3.2, 2.6, 2.4);
  pole.castShadow = true;
  mastGroup.add(pole);

  const bannerMat = new THREE.MeshStandardMaterial({
    color: bannerColorHex,
    roughness: 0.72,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const bannerCloth = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.92), bannerMat);
  bannerCloth.position.set(4.0, 4.65, 2.4);
  mastGroup.add(bannerCloth);
  root.add(mastGroup);

  const applyStage = (stage: number) => {
    stageGroups[0].visible = stage === 0;
    stageGroups[1].visible = stage >= 1;
    stageGroups[2].visible = stage >= 2;
    stageGroups[3].visible = stage >= 3;
    stageGroups[4].visible = stage >= 4;
    stageGroups[5].visible = stage >= 5;
    mastGroup.visible = stage >= 1;
  };

  applyStage(0);

  return {
    root,
    stageGroups,
    bannerMat,
    bannerCloth,
    flameGroup,
    warmRing,
    fireLight,
    applyStage,
  };
}

export function buildWolf(mats: MaterialLibrary): AnimalRig {
  const root = new THREE.Group();
  root.add(makeContactShadow(mats, 0.85));

  const bodyMat = mats.wolfFur.clone();
  const lightMat = mats.wolfLight.clone();
  const flashMaterials = [bodyMat, lightMat];

  const body = new THREE.Group();
  body.position.y = 0.72;
  root.add(body);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.44, 1.18), bodyMat);
  torso.castShadow = true;
  body.add(torso);

  const chestRuff = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), lightMat);
  chestRuff.scale.set(0.95, 0.95, 1.15);
  chestRuff.position.set(0, 0.04, 0.42);
  body.add(chestRuff);

  const head = new THREE.Group();
  head.position.set(0, 0.24, 0.68);
  body.add(head);

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.36), bodyMat);
  cranium.castShadow = true;
  head.add(cranium);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.28), lightMat);
  snout.position.set(0, -0.05, 0.26);
  head.add(snout);

  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 6, 6),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3 })
  );
  nose.position.set(0, -0.02, 0.4);
  head.add(nose);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), eyeMat);
  eyeL.position.set(-0.1, 0.06, 0.18);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.1;
  head.add(eyeL, eyeR);

  const earGeo = new THREE.ConeGeometry(0.065, 0.18, 5);
  const earL = new THREE.Mesh(earGeo, bodyMat);
  earL.position.set(-0.11, 0.21, -0.04);
  const earR = earL.clone();
  earR.position.x = 0.11;
  head.add(earL, earR);

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 0.68, 7), bodyMat);
  tail.rotation.x = -0.9;
  tail.position.set(0, 0.05, -0.78);
  body.add(tail);

  const legOffsets: [number, number][] = [
    [-0.18, 0.4],
    [0.18, 0.4],
    [-0.18, -0.4],
    [0.18, -0.4],
  ];
  const legs: THREE.Group[] = legOffsets.map(([lx, lz]) => {
    const lg = new THREE.Group();
    lg.position.set(lx, 0.56, lz);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.58, 8), lightMat);
    mesh.position.y = -0.28;
    mesh.castShadow = true;
    lg.add(mesh);
    root.add(lg);
    return lg;
  });

  return { root, body, head, legs, tail, flashMaterials };
}

export function buildPolarBear(mats: MaterialLibrary): AnimalRig {
  const root = new THREE.Group();
  root.add(makeContactShadow(mats, 1.45));

  const fur = mats.bearFur.clone();
  const flashMaterials = [fur];

  const body = new THREE.Group();
  body.position.y = 1.05;
  root.add(body);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.92, 1.85), fur);
  torso.castShadow = true;
  body.add(torso);

  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), fur);
  hump.scale.set(0.95, 0.8, 1.0);
  hump.position.set(0, 0.28, 0.42);
  body.add(hump);

  const head = new THREE.Group();
  head.position.set(0, 0.34, 1.15);
  body.add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.54, 0.62), fur);
  skull.castShadow = true;
  head.add(skull);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.36), fur);
  snout.position.set(0, -0.09, 0.38);
  head.add(snout);

  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.25 })
  );
  nose.position.set(0, -0.04, 0.57);
  head.add(nose);

  const earGeo = new THREE.SphereGeometry(0.095, 8, 8);
  const earL = new THREE.Mesh(earGeo, fur);
  earL.position.set(-0.24, 0.28, -0.04);
  const earR = earL.clone();
  earR.position.x = 0.24;
  head.add(earL, earR);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), eyeMat);
  eyeL.position.set(-0.18, 0.1, 0.31);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.18;
  head.add(eyeL, eyeR);

  const legOffsets: [number, number][] = [
    [-0.4, 0.64],
    [0.4, 0.64],
    [-0.4, -0.64],
    [0.4, -0.64],
  ];
  const legs: THREE.Group[] = legOffsets.map(([lx, lz]) => {
    const lg = new THREE.Group();
    lg.position.set(lx, 0.85, lz);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.86, 10), fur);
    mesh.position.y = -0.43;
    mesh.castShadow = true;
    lg.add(mesh);
    root.add(lg);
    return lg;
  });

  return { root, body, head, legs, tail: null, flashMaterials };
}

export function buildSnowyPine(mats: MaterialLibrary, scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.add(makeContactShadow(mats, 2.05));
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.2, 8), mats.bark);
  trunk.position.y = 1.1;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const tiers = [
    { y: 2.35, r: 1.85, h: 2.2, mat: mats.pineFoliageDark },
    { y: 3.55, r: 1.48, h: 2.0, mat: mats.pineFoliage },
    { y: 4.65, r: 1.05, h: 1.75, mat: mats.pineFoliageDark },
  ];
  tiers.forEach((t) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 8), t.mat);
    cone.position.y = t.y;
    cone.castShadow = true;
    cone.receiveShadow = true;
    g.add(cone);

    const snow = new THREE.Mesh(new THREE.ConeGeometry(t.r * 0.92, t.h * 0.45, 8), mats.snowCap);
    snow.position.y = t.y + t.h * 0.3;
    snow.castShadow = true;
    snow.receiveShadow = true;
    g.add(snow);
  });

  g.scale.setScalar(scale);
  return g;
}

export function buildRockNode(mats: MaterialLibrary, scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.add(makeContactShadow(mats, 1.55));
  const main = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), mats.rock);
  main.scale.set(1.2, 0.85, 1.05);
  main.position.y = 0.56;
  main.castShadow = true;
  main.receiveShadow = true;
  g.add(main);

  const side = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), mats.rock);
  side.position.set(0.75, 0.32, 0.35);
  side.rotation.set(0.4, 0.8, 0.2);
  side.castShadow = true;
  side.receiveShadow = true;
  g.add(side);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.16, 1.0), mats.snowCap);
  cap.position.set(-0.08, 1.18, 0);
  cap.rotation.set(0.15, 0.4, -0.1);
  cap.receiveShadow = true;
  g.add(cap);

  const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.68, 5), mats.iceCrystal);
  crystal.position.set(-0.48, 0.92, 0.48);
  crystal.rotation.set(0.35, 0.2, 0.4);
  crystal.castShadow = true;
  g.add(crystal);

  g.scale.setScalar(scale);
  return g;
}

export function buildSupplyCrate(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.add(makeContactShadow(mats, 0.7));

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.72), mats.crateWood);
  box.position.y = 0.36;
  box.castShadow = true;
  box.receiveShadow = true;
  g.add(box);

  const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.75, 0.76), mats.metal);
  bandL.position.set(-0.32, 0.37, 0);
  const bandR = bandL.clone();
  bandR.position.x = 0.32;
  g.add(bandL, bandR);

  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.08), mats.gold);
  clasp.position.set(0, 0.48, 0.37);
  g.add(clasp);

  return g;
}

export interface BoatRig {
  root: THREE.Group;
  hull: THREE.Group;
  lanternLight: THREE.PointLight | null;
  flag: THREE.Mesh;
}

export function buildArcticBoat(mats: MaterialLibrary): BoatRig {
  const root = new THREE.Group();
  const hull = new THREE.Group();
  root.add(hull);

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x163a5f,
    roughness: 0.46,
    metalness: 0.14,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.45,
    metalness: 0.18,
  });
  const deckMat = mats.timber;
  const darkWoodMat = mats.bark;
  const buoyMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.52,
    metalness: 0.05,
  });

  // Main keel & hull bottom
  const keel = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 4.6), hullMat);
  keel.position.set(0, 0.22, -0.2);
  keel.castShadow = true;
  keel.receiveShadow = true;
  hull.add(keel);

  // Pointed prow (+Z forward)
  const prowGeo = new THREE.ConeGeometry(1.52, 2.2, 4);
  prowGeo.rotateX(Math.PI / 2);
  prowGeo.rotateZ(Math.PI / 4);
  const prow = new THREE.Mesh(prowGeo, hullMat);
  prow.scale.set(0.98, 0.46, 1.0);
  prow.position.set(0, 0.38, 2.95);
  prow.castShadow = true;
  hull.add(prow);

  // Amber side bumper strakes
  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 4.8), trimMat);
  railL.position.set(-1.12, 0.62, -0.15);
  railL.castShadow = true;
  const railR = railL.clone();
  railR.position.x = 1.12;
  hull.add(railL, railR);

  // Slatted wooden gunwale walls
  const gunwaleL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 4.65), darkWoodMat);
  gunwaleL.position.set(-1.05, 0.88, -0.2);
  const gunwaleR = gunwaleL.clone();
  gunwaleR.position.x = 1.05;
  const stern = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.72, 0.22), hullMat);
  stern.position.set(0, 0.52, -2.5);
  stern.castShadow = true;
  hull.add(gunwaleL, gunwaleR, stern);

  // Deck floor planks
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.14, 4.5), deckMat);
  deck.position.set(0, 0.48, -0.18);
  deck.receiveShadow = true;
  hull.add(deck);

  // Cross benches
  [-1.35, 0.2, 1.45].forEach((bz) => {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.42), darkWoodMat);
    bench.position.set(0, 0.76, bz);
    bench.castShadow = true;
    hull.add(bench);
  });

  // Helm console & brass wheel
  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.78, 0.5), darkWoodMat);
  consoleBox.position.set(0, 0.9, 0.88);
  consoleBox.castShadow = true;
  hull.add(consoleBox);

  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 6, 12), mats.gold);
  wheel.position.set(0, 1.24, 0.58);
  wheel.rotation.x = 0.3;
  hull.add(wheel);

  // Aft outboard motor & rudder
  const motorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.56, 0.56), mats.metal);
  motorHousing.position.set(0, 0.95, -2.68);
  motorHousing.castShadow = true;
  const motorShaft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.85, 0.2), mats.metal);
  motorShaft.position.set(0, 0.35, -2.72);
  hull.add(motorHousing, motorShaft);

  // Mast, warm bow lantern, and waving pennant flag
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.7, 7), darkWoodMat);
  mast.position.set(0, 1.95, 1.65);
  mast.castShadow = true;
  hull.add(mast);

  const crossArm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.08), darkWoodMat);
  crossArm.position.set(0, 2.72, 1.65);
  hull.add(crossArm);

  const lanternGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  lanternGlow.position.set(0, 2.52, 1.9);
  hull.add(lanternGlow);

  const lanternLight = new THREE.PointLight(0xfbbf24, 4.2, 14, 2);
  lanternLight.position.set(0, 2.52, 1.95);
  hull.add(lanternLight);

  const flagMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.44, 2, 1), flagMat);
  flag.position.set(0.46, 3.05, 1.65);
  hull.add(flag);

  // Life-ring buoy mounted on starboard rail
  const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.085, 8, 14), buoyMat);
  buoy.position.set(1.22, 0.72, -0.75);
  buoy.rotation.y = Math.PI / 2;
  hull.add(buoy);

  return { root, hull, lanternLight, flag };
}

export function buildWoodenDock(mats: MaterialLibrary, length = 14): THREE.Group {
  const g = new THREE.Group();
  const deckY = 0.25;
  const width = 4.2;

  // Main deck planks along +X direction (starting at x=0 shoreward, extending to x=length seaward)
  const plankCount = Math.max(8, Math.round(length / 0.85));
  const step = length / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(step * 0.86, 0.18, width),
      i % 2 === 0 ? mats.timber : mats.bark
    );
    plank.position.set(i * step + step * 0.5, deckY, 0);
    plank.receiveShadow = true;
    plank.castShadow = true;
    g.add(plank);
  }

  // Side beams
  [-width / 2 + 0.2, width / 2 - 0.2].forEach((bz) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(length, 0.28, 0.26), mats.bark);
    beam.position.set(length / 2, deckY - 0.16, bz);
    beam.castShadow = true;
    g.add(beam);
  });

  // Pilings into ocean water
  const pairCount = Math.max(3, Math.round(length / 4.2));
  for (let i = 0; i <= pairCount; i++) {
    const px = 0.8 + (i / pairCount) * (length - 1.4);
    [-width / 2 + 0.22, width / 2 - 0.22].forEach((pz) => {
      const postH = i === pairCount ? 4.4 : 3.2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, postH, 7), mats.bark);
      post.position.set(px, deckY + (i === pairCount ? 0.5 : -0.25) - (postH - 2.6) * 0.3, pz);
      post.castShadow = true;
      g.add(post);

      // Harbor lanterns on the seaward end pilings
      if (i === pairCount) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.46), mats.metal);
        cap.position.set(px, deckY + 1.98, pz);
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xfde047 })
        );
        bulb.position.set(px, deckY + 1.72, pz);
        g.add(cap, bulb);
      }
    });
  }

  // End bumper & mooring bollards
  const endLight = new THREE.PointLight(0xfbbf24, 5.2, 18, 2);
  endLight.position.set(length - 0.6, deckY + 2.1, 0);
  g.add(endLight);

  return g;
}

export function buildIslandBeacon(mats: MaterialLibrary, accentColor: number): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.45, 1.1, 7), mats.rock);
  base.position.y = 0.55;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.58, 5.8, 7), mats.timber);
  post.position.y = 3.5;
  post.castShadow = true;
  g.add(post);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.62, 0.4, 8), mats.metal);
  collar.position.y = 6.2;
  g.add(collar);

  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.58, 1),
    new THREE.MeshBasicMaterial({ color: accentColor })
  );
  orb.position.y = 7.0;
  g.add(orb);

  const beaconLight = new THREE.PointLight(accentColor, 6.0, 26, 2);
  beaconLight.position.y = 7.1;
  g.add(beaconLight);

  return g;
}

