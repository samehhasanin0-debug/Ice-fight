export type Language = 'ar' | 'en';

export type Gender = 'male' | 'female';

export type FaceShapeId = 'oval' | 'square' | 'round' | 'sharp';

export interface CharacterAppearance {
  hairColor: string;
  faceShape: FaceShapeId;
  jacketColor: string;
  bootColor: string;
}

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  hairColor: '#2a1e17',
  faceShape: 'oval',
  jacketColor: '#1e3f5a',
  bootColor: '#4a311f',
};

export const HAIR_COLOR_OPTIONS: { id: string; label: string; hex: string }[] = [
  { id: 'black', label: 'أسود', hex: '#1c1917' },
  { id: 'brown', label: 'بني', hex: '#4a2e1d' },
  { id: 'chestnut', label: 'كستنائي', hex: '#7c3f23' },
  { id: 'blonde', label: 'أشقر', hex: '#d4a652' },
  { id: 'silver', label: 'فضي', hex: '#cbd5e1' },
];

export const FACE_SHAPE_OPTIONS: { id: FaceShapeId; label: string }[] = [
  { id: 'oval', label: 'بيضاوي' },
  { id: 'square', label: 'مربع' },
  { id: 'round', label: 'دائري' },
  { id: 'sharp', label: 'حاد' },
];

export const JACKET_COLOR_OPTIONS: { id: string; label: string; hex: string }[] = [
  { id: 'arcticBlue', label: 'أزرق قطبي', hex: '#1e3f5a' },
  { id: 'ember', label: 'برتقالي', hex: '#b45309' },
  { id: 'crimson', label: 'قرمزي', hex: '#9f1239' },
  { id: 'forest', label: 'أخضر', hex: '#14532d' },
  { id: 'teal', label: 'فيروزي', hex: '#0f766e' },
  { id: 'slate', label: 'رمادي داكن', hex: '#334155' },
];

export const BOOT_COLOR_OPTIONS: { id: string; label: string; hex: string }[] = [
  { id: 'leather', label: 'بني جلدي', hex: '#4a311f' },
  { id: 'black', label: 'أسود', hex: '#18181b' },
  { id: 'tan', label: 'عسلي', hex: '#854d27' },
  { id: 'snow', label: 'رمادي ثلجي', hex: '#64748b' },
  { id: 'burgundy', label: 'عنابي', hex: '#5b1f29' },
];

export type CameraMode = 'third' | 'first';

export type SoldierOrder = 'defend' | 'assault';

export type MusicTrackId = 'explore' | 'combat' | 'storm' | 'assault';

export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'levelComplete'
  | 'gameOver';

export type ToolId = 'axe' | 'pickaxe' | 'spear' | 'hammer' | 'smg' | 'rifle' | 'lmg';

export interface ToolSpec {
  id: ToolId;
  name: string;
  shortDesc: string;
  damage: number;
  range: number;
  cooldown: number;
  woodBonus: number;
  stoneBonus: number;
  buildBonus: number;
  isGun?: boolean;
  pointCost?: number;
  bulletSpeed?: number;
  bulletColor?: number;
}

export const TOOL_SPECS: Record<ToolId, ToolSpec> = {
  axe: {
    id: 'axe',
    name: 'فأس خشب',
    shortDesc: 'قطع الأخشاب وقتال متوسط',
    damage: 22,
    range: 2.8,
    cooldown: 0.42,
    woodBonus: 2,
    stoneBonus: 1,
    buildBonus: 1,
  },
  pickaxe: {
    id: 'pickaxe',
    name: 'معول حجر',
    shortDesc: 'تعدين الحجر وكسر الدروع',
    damage: 20,
    range: 2.7,
    cooldown: 0.48,
    woodBonus: 1,
    stoneBonus: 2,
    buildBonus: 1,
  },
  spear: {
    id: 'spear',
    name: 'رمح قتالي',
    shortDesc: 'قتال بعيد ومدمر للأعداء',
    damage: 34,
    range: 3.7,
    cooldown: 0.46,
    woodBonus: 0,
    stoneBonus: 0,
    buildBonus: 0,
  },
  hammer: {
    id: 'hammer',
    name: 'مطرقة بناء',
    shortDesc: 'تشييد وإصلاح المأوى والسور',
    damage: 14,
    range: 2.6,
    cooldown: 0.4,
    woodBonus: 0,
    stoneBonus: 0,
    buildBonus: 3,
  },
  smg: {
    id: 'smg',
    name: 'رشاش خفيف',
    shortDesc: 'إطلاق سريع جداً برصاص حي',
    damage: 19,
    range: 18,
    cooldown: 0.14,
    woodBonus: 0,
    stoneBonus: 0,
    buildBonus: 0,
    isGun: true,
    pointCost: 220,
    bulletSpeed: 38,
    bulletColor: 0xfde047,
  },
  rifle: {
    id: 'rifle',
    name: 'بندقية آلية',
    shortDesc: 'مدى طويل وقوة نارية عالية',
    damage: 33,
    range: 24,
    cooldown: 0.2,
    woodBonus: 0,
    stoneBonus: 0,
    buildBonus: 0,
    isGun: true,
    pointCost: 480,
    bulletSpeed: 46,
    bulletColor: 0xfb923c,
  },
  lmg: {
    id: 'lmg',
    name: 'رشاش ثقيل',
    shortDesc: 'سلاح دمار سريع للمعارك الكبرى',
    damage: 42,
    range: 26,
    cooldown: 0.13,
    woodBonus: 0,
    stoneBonus: 0,
    buildBonus: 0,
    isGun: true,
    pointCost: 850,
    bulletSpeed: 50,
    bulletColor: 0x38bdf8,
  },
};

export interface OutfitSpec {
  id: string;
  name: string;
  shortDesc: string;
  parkaColor: number;
  pantsColor: number;
  trimColor: number;
  previewHex: string;
  pointCost: number;
  coatArmorBonus: number; // extra cold/damage protection %
}

export const OUTFIT_CATALOG: OutfitSpec[] = [
  {
    id: 'default',
    name: 'بدلة الاستكشاف',
    shortDesc: 'المعطف القطبي الأساسي',
    parkaColor: 0x1e3f5a,
    pantsColor: 0x262d36,
    trimColor: 0xd9cfc0,
    previewHex: '#1e3f5a',
    pointCost: 0,
    coatArmorBonus: 0,
  },
  {
    id: 'hunter',
    name: 'زي الصياد القرمزي',
    shortDesc: 'مقاومة برد +12% · مظهر قتالي',
    parkaColor: 0x9f1239,
    pantsColor: 0x1f2937,
    trimColor: 0xf3e8d6,
    previewHex: '#9f1239',
    pointCost: 160,
    coatArmorBonus: 0.12,
  },
  {
    id: 'snowwolf',
    name: 'تمويه الذئب الأبيض',
    shortDesc: 'مقاومة برد +20% · تمويه ثلجي',
    parkaColor: 0xcbd5e1,
    pantsColor: 0x334155,
    trimColor: 0xffffff,
    previewHex: '#cbd5e1',
    pointCost: 300,
    coatArmorBonus: 0.2,
  },
  {
    id: 'vanguard',
    name: 'درع الحرس الفولاذي',
    shortDesc: 'مقاومة برد وضرر +28%',
    parkaColor: 0x18181b,
    pantsColor: 0x27272a,
    trimColor: 0x38bdf8,
    previewHex: '#18181b',
    pointCost: 480,
    coatArmorBonus: 0.28,
  },
  {
    id: 'commander',
    name: 'بدلة القائد الذهبية',
    shortDesc: 'أقصى حماية +36% ومظهر ملكي',
    parkaColor: 0x92400e,
    pantsColor: 0x1c1917,
    trimColor: 0xfbbf24,
    previewHex: '#b45309',
    pointCost: 720,
    coatArmorBonus: 0.36,
  },
];

export const DEFENSE_PRICES = {
  soldierBase: 140,
  soldierStep: 110,
  maxSoldiers: 5,
  turretBase: 260,
  turretStep: 180,
  maxTurrets: 2,
  wallBuildPoints: 140,
  wallRepairPoints: 70,
  wallMaxHp: 240,
  boatPoints: 1200,
};

export interface ShelterStageSpec {
  stage: number;
  name: string;
  shortLabel: string;
  wood: number;
  stone: number;
  fur: number;
  warmthBonus: number;
  scoreBonus: number;
  coinsBonus: number;
}

export const SHELTER_STAGES: ShelterStageSpec[] = [
  {
    stage: 0,
    name: 'أرض مخصصة',
    shortLabel: 'ابدأ البناء',
    wood: 0,
    stone: 0,
    fur: 0,
    warmthBonus: 0,
    scoreBonus: 0,
    coinsBonus: 0,
  },
  {
    stage: 1,
    name: 'الأساس الأرضي',
    shortLabel: 'تأسيس الأرضية',
    wood: 4,
    stone: 3,
    fur: 0,
    warmthBonus: 12,
    scoreBonus: 150,
    coinsBonus: 40,
  },
  {
    stage: 2,
    name: 'الجدران الخشبية',
    shortLabel: 'رفع الجدران',
    wood: 6,
    stone: 2,
    fur: 1,
    warmthBonus: 20,
    scoreBonus: 250,
    coinsBonus: 65,
  },
  {
    stage: 3,
    name: 'السقف المعزول',
    shortLabel: 'تركيب السقف',
    wood: 6,
    stone: 4,
    fur: 2,
    warmthBonus: 28,
    scoreBonus: 400,
    coinsBonus: 100,
  },
  {
    stage: 4,
    name: 'موقد التدفئة',
    shortLabel: 'إشعال الموقد',
    wood: 5,
    stone: 5,
    fur: 2,
    warmthBonus: 45,
    scoreBonus: 550,
    coinsBonus: 140,
  },
  {
    stage: 5,
    name: 'سياج الدفاع والبرج',
    shortLabel: 'تحصين المأوى',
    wood: 8,
    stone: 6,
    fur: 3,
    warmthBonus: 60,
    scoreBonus: 800,
    coinsBonus: 220,
  },
];

export interface Resources {
  wood: number;
  stone: number;
  fur: number;
  rations: number;
}

export interface Upgrades {
  weaponLevel: number;
  coatLevel: number;
  toolLevel: number;
}

export interface RivalHudMarker {
  id: string;
  name: string;
  screenX: number;
  screenY: number;
  visible: boolean;
  captured: boolean;
  hp: number;
  maxHp: number;
  distance: number;
  stage: number;
}

export interface RemotePlayerMarker {
  id: string;
  name: string;
  screenX: number;
  screenY: number;
  visible: boolean;
  hp: number;
  distance: number;
}

export interface MinimapEntity {
  x: number;
  z: number;
  kind:
    | 'home'
    | 'rival'
    | 'rivalCaptured'
    | 'wolf'
    | 'bear'
    | 'crate'
    | 'friend'
    | 'soldier'
    | 'enemySoldier'
    | 'boat'
    | 'islandRival'
    | 'islandRivalCaptured';
  label?: string;
}

export interface LevelGoal {
  targetShelterStage: number;
  targetKills: number;
  targetCaptures: number;
  wolvesCount: number;
  bearsCount: number;
  rivalsCount: number;
  enemySoldiersPerBase: number;
  raidIntervalSec: number;
  blizzardFrequency: number;
}

export function getLevelGoal(level: number): LevelGoal {
  const capped = Math.min(level, 12);
  return {
    targetShelterStage: Math.min(5, Math.max(3, level + 2)),
    targetKills: 4 + Math.floor(level * 2.2),
    targetCaptures: Math.min(4, Math.max(1, Math.ceil(level * 0.85))),
    wolvesCount: 4 + Math.min(7, level + 1),
    bearsCount: level >= 1 ? Math.min(4, Math.max(1, Math.ceil(level * 0.65))) : 0,
    rivalsCount: Math.min(4, 2 + Math.floor((level - 1) * 0.7)),
    enemySoldiersPerBase: Math.min(3, 1 + Math.floor(level / 2)),
    raidIntervalSec: Math.max(16, 34 - level * 2.4),
    blizzardFrequency: 0.9 + capped * 0.16,
  };
}

export interface LeaderboardEntry {
  name: string;
  gender: Gender;
  score: number;
  coins: number;
  level: number;
  capturedBases: number;
  isPlayer?: boolean;
}

export interface ActionPrompt {
  label: string;
  kind: 'gather' | 'build' | 'attack' | 'loot' | 'warm' | 'capture' | 'board' | 'disembark';
  canDo: boolean;
  costText?: string;
}

export interface FloatingCallout {
  id: number;
  text: string;
  color: string;
  x: number;
  y: number;
}

export interface OnlinePlayerInfo {
  id: string;
  code?: string;
  name: string;
  gender: Gender;
  outfitId: string;
  roomId: string;
}

export interface FriendInvite {
  inviteId: string;
  fromId: string;
  fromName: string;
  fromCode?: string;
  roomId: string;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  gender: Gender;
  outfitId: string;
  tool: ToolId;
  x: number;
  z: number;
  rotY: number;
  hp: number;
  shelterStage: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  level: number;
  playerName: string;
  gender: Gender;
  hp: number;
  maxHp: number;
  warmth: number;
  maxWarmth: number;
  score: number;
  coins: number;
  resources: Resources;
  activeTool: ToolId;
  ownedTools: ToolId[];
  ownedOutfits: string[];
  activeOutfit: string;
  soldiersCount: number;
  turretsCount: number;
  wallBuilt: boolean;
  wallHp: number;
  wallMaxHp: number;
  shelterStage: number;
  inWarmZone: boolean;
  isBlizzard: boolean;
  blizzardIntensity: number;
  stormCountdown: number;
  kills: number;
  targetKills: number;
  captured: number;
  targetCaptures: number;
  targetShelterStage: number;
  upgrades: Upgrades;
  actionPrompt: ActionPrompt | null;
  playerX: number;
  playerZ: number;
  playerRotY: number;
  minimapEntities: MinimapEntity[];
  rivalMarkers: RivalHudMarker[];
  remotePlayerMarkers: RemotePlayerMarker[];
  callouts: FloatingCallout[];
  muted: boolean;
  musicMuted: boolean;
  damageFlash: number;
  failReason: 'cold' | 'combat' | null;
  levelRewardCoins: number;
  levelRewardScore: number;
  totalCapturedAllTime: number;
  toastText: string | null;
  cameraMode: CameraMode;
  soldierOrder: SoldierOrder;
  enemySoldiersAlive: number;
  musicTrack: MusicTrackId;
  boatOwned: boolean;
  boatUnlocked: boolean;
  inBoat: boolean;
  nearBoat: boolean;
  canDisembark: boolean;
  mainlandCaptured: number;
  mainlandTotal: number;
  islandsCaptured: number;
  islandsTotal: number;
  boatX: number;
  boatZ: number;
}

export interface PersistedProgress {
  language?: Language;
  playerName: string;
  gender: Gender;
  appearance: CharacterAppearance;
  highScore: number;
  highestLevel: number;
  totalCoins: number;
  totalCaptured: number;
  ownedTools: ToolId[];
  ownedOutfits: string[];
  activeOutfit: string;
  boatOwned?: boolean;
  leaderboard: LeaderboardEntry[];
}

export const DEFAULT_RIVAL_NAMES: { name: string; gender: Gender; banner: number }[] = [
  { name: 'عمر الشمالي', gender: 'male', banner: 0xd94646 },
  { name: 'سارة الجليدية', gender: 'female', banner: 0x7c3aed },
  { name: 'خالد الصياد', gender: 'male', banner: 0xd97706 },
  { name: 'نورة القطب', gender: 'female', banner: 0x0891b2 },
  { name: 'فهد الثلج', gender: 'male', banner: 0xbe123c },
  { name: 'ريم البرد', gender: 'female', banner: 0x4f46e5 },
];
