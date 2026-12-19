import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { audio } from './audio';
import { createMaterialLibrary, type MaterialLibrary } from './materials';
import {
  buildArcticBoat,
  buildDestructibleWallRing,
  buildHumanCharacter,
  buildIslandBeacon,
  buildMachineGunTurret,
  buildPolarBear,
  buildRockNode,
  buildShelterStructure,
  buildSnowyPine,
  buildSupplyCrate,
  buildWolf,
  buildWoodenDock,
  createToolMesh,
  type AnimalRig,
  type BoatRig,
  type DestructibleWallRig,
  type HumanRig,
  type ShelterRig,
  type TurretRig,
} from './models';
import {
  findNearestLandSpot,
  groundHeightAt,
  HOME_PLOT,
  ICE_LAKE_SPOT,
  isOnWalkableLand,
  isSailableWater,
  MAINLAND_DOCK,
  MAINLAND_SHORE_RADIUS,
  OCEAN_LEVEL,
  OUTER_ISLANDS,
  RIVAL_PLOTS,
  WORLD_MAP_LIMIT,
  WORLD_PLAY_RADIUS,
  WORLD_VISUAL_RADIUS,
} from './terrain';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import {
  DEFENSE_PRICES,
  DEFAULT_APPEARANCE,
  DEFAULT_RIVAL_NAMES,
  getLevelGoal,
  OUTFIT_CATALOG,
  SHELTER_STAGES,
  TOOL_SPECS,
  type ActionPrompt,
  type CameraMode,
  type CharacterAppearance,
  type FloatingCallout,
  type GamePhase,
  type Gender,
  type HudSnapshot,
  type MinimapEntity,
  type MusicTrackId,
  type RemotePlayerMarker,
  type RemotePlayerState,
  type Resources,
  type RivalHudMarker,
  type SoldierOrder,
  type ToolId,
  type Upgrades,
} from './types';

interface ResourceNode {
  id: number;
  kind: 'tree' | 'rock' | 'crate';
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  mesh: THREE.Group;
  depleted: boolean;
  respawnTimer: number;
  shakeTimer: number;
  radius: number;
}

interface EnemyAnimal {
  id: number;
  kind: 'wolf' | 'bear';
  x: number;
  z: number;
  vx: number;
  vz: number;
  rotY: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  homeX: number;
  homeZ: number;
  rig: AnimalRig;
  state: 'patrol' | 'chase' | 'windup' | 'attack' | 'recover';
  stateTimer: number;
  attackCooldown: number;
  hitFlash: number;
  animPhase: number;
  dead: boolean;
  respawnTimer: number;
  radius: number;
}

interface RivalBase {
  id: string;
  name: string;
  gender: Gender;
  x: number;
  z: number;
  stage: number;
  hp: number;
  maxHp: number;
  captured: boolean;
  shelterRig: ShelterRig;
  guardRig: HumanRig | null;
  guardX: number;
  guardZ: number;
  guardRotY: number;
  guardHp: number;
  guardMaxHp: number;
  guardAlive: boolean;
  guardState: 'patrol' | 'chase' | 'windup' | 'recover';
  guardTimer: number;
  guardCooldown: number;
  guardHitFlash: number;
  guardSwing: number;
  guardAnimPhase: number;
  bannerColor: number;
  isIsland: boolean;
  islandId?: string;
}

interface DefenderSoldier {
  id: number;
  rig: HumanRig;
  x: number;
  z: number;
  rotY: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  dead: boolean;
  respawnTimer: number;
  patrolAngle: number;
  fireCooldown: number;
  animPhase: number;
}

interface EnemySoldier {
  id: number;
  rivalId: string;
  rig: HumanRig;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  rotY: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  fireCooldown: number;
  animPhase: number;
  raiding: boolean;
  dead: boolean;
  damage: number;
}

interface DefenseTurret {
  id: number;
  rig: TurretRig;
  x: number;
  z: number;
  fireCooldown: number;
  flashTimer: number;
}

interface Bullet {
  active: boolean;
  fromPlayer: boolean;
  fromEnemy: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  life: number;
  color: THREE.Color;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
  gravity: number;
}

interface RemotePeerEntry {
  state: RemotePlayerState;
  rig: HumanRig;
  animPhase: number;
}

const _v3 = new THREE.Vector3();
const _v3CamTarget = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export interface EngineCallbacks {
  onHud: (snapshot: HudSnapshot) => void;
  onPersist: (
    score: number,
    coins: number,
    level: number,
    totalCaptured: number,
    ownedTools: ToolId[],
    ownedOutfits: string[],
    activeOutfit: string
  ) => void;
  onLocalSync?: (state: {
    x: number;
    z: number;
    rotY: number;
    tool: ToolId;
    outfitId: string;
    gender: Gender;
    hp: number;
    shelterStage: number;
  }) => void;
  onLocalShot?: (shot: {
    x: number;
    y: number;
    z: number;
    dirX: number;
    dirZ: number;
    colorHex: number;
  }) => void;
  onBoatPurchased?: () => void;
}

export class ArcticSurvivalEngine {
  private container: HTMLElement;
  private cb: EngineCallbacks;

  private isSoftwareGl = false;
  private isMobileGpu = false;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fog!: THREE.FogExp2;
  private tex!: ProceduralTextures;
  private mats!: MaterialLibrary;

  private worldGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();
  private defenseGroup = new THREE.Group();
  private remoteGroup = new THREE.Group();

  private playerRig!: HumanRig;
  private homeShelter!: ShelterRig;
  private wallRig!: DestructibleWallRig;
  private oceanMesh!: THREE.Mesh;
  private boatRig: BoatRig | null = null;
  private snowPoints!: THREE.Points;
  private snowPositions!: Float32Array;
  private skyDome!: THREE.Mesh;
  private skyUniforms!: {
    uZenithColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uStorm: { value: number };
    uTime: { value: number };
  };
  private fpGroup = new THREE.Group();
  private fpToolHolder = new THREE.Group();
  private fpTools!: Record<ToolId, THREE.Group>;
  private fpMuzzleFlash!: THREE.Mesh;

  private particleMesh!: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private readonly MAX_PARTICLES = 140;

  private bulletMesh!: THREE.InstancedMesh;
  private bullets: Bullet[] = [];
  private readonly MAX_BULLETS = 96;

  // Game state
  private phase: GamePhase = 'title';
  private level = 1;
  private playerName = 'طارق';
  private gender: Gender = 'male';
  private appearance: CharacterAppearance = { ...DEFAULT_APPEARANCE };
  private playerX = 0;
  private playerZ = 6.2;
  private playerRotY = Math.PI;
  private playerHp = 100;
  private maxHp = 100;
  private warmth = 100;
  private maxWarmth = 100;
  private score = 0;
  private coins = 60;
  private activeTool: ToolId = 'axe';
  private ownedTools: ToolId[] = ['axe', 'pickaxe', 'spear', 'hammer'];
  private ownedOutfits: string[] = ['default'];
  private activeOutfit = 'default';

  private shelterStage = 0;
  private wallBuilt = false;
  private wallHp = 0;
  private readonly wallMaxHp = DEFENSE_PRICES.wallMaxHp;
  private soldierOrder: SoldierOrder = 'defend';
  private soldiers: DefenderSoldier[] = [];
  private enemySoldiers: EnemySoldier[] = [];
  private turrets: DefenseTurret[] = [];
  private remotePeers = new Map<string, RemotePeerEntry>();
  private raidTimer = 26;
  private smokeTimer = 0;

  // Arctic Boat & Islands progression
  private boatOwned = false;
  private inBoat = false;
  private boatX = MAINLAND_DOCK.boatSpawnX;
  private boatZ = MAINLAND_DOCK.boatSpawnZ;
  private boatRotY = MAINLAND_DOCK.angle + Math.PI / 2;
  private boatSpeed = 0;
  private wakeTimer = 0;

  private kills = 0;
  private capturedThisLevel = 0;
  private totalCapturedAllTime = 0;
  private levelRewardCoins = 0;
  private levelRewardScore = 0;
  private failReason: 'cold' | 'combat' | null = null;

  private resources: Resources = { wood: 4, stone: 3, fur: 0, rations: 2 };
  private upgrades: Upgrades = { weaponLevel: 1, coatLevel: 1, toolLevel: 1 };

  private nodes: ResourceNode[] = [];
  private enemies: EnemyAnimal[] = [];
  private rivals: RivalBase[] = [];

  // Combat & feel
  private swingTimer = 0;
  private swingCooldown = 0;
  private actionHeld = false;
  private playerAnimPhase = 0;
  private playerHitFlash = 0;
  private damageFlash = 0;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private elapsedTime = 0;
  private muzzleLight!: THREE.PointLight;
  private muzzleTimer = 0;

  // Blizzard cycle
  private stormCycleTimer = 18;
  private isBlizzard = false;
  private blizzardIntensity = 0;
  private toastText: string | null = null;
  private toastTimer = 0;

  private callouts: (FloatingCallout & { life: number; wx: number; wy: number; wz: number })[] = [];
  private calloutSeq = 1;

  // Input state
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private cameraMode: CameraMode = 'third';
  private cameraYawOffset = 0;
  private cameraPitch = 0;
  private dragPointerId: number | null = null;
  private lastDragX = 0;
  private lastDragY = 0;

  // Loop & throttling
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private hudTimer = 0;
  private syncTimer = 0;
  private nextId = 1;

  private readonly clearSky = new THREE.Color(0x9fc4e2);
  private readonly stormSky = new THREE.Color(0x5b6f86);
  private readonly currentSky = new THREE.Color(0x9fc4e2);

  constructor(
    container: HTMLElement,
    initial: {
      name: string;
      gender: Gender;
      appearance?: CharacterAppearance;
      ownedTools: ToolId[];
      ownedOutfits: string[];
      activeOutfit: string;
      boatOwned?: boolean;
    },
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.playerName = initial.name || 'طارق';
    this.gender = initial.gender;
    if (initial.appearance) {
      this.appearance = { ...initial.appearance };
    }
    this.ownedTools = [...initial.ownedTools];
    this.ownedOutfits = [...initial.ownedOutfits];
    this.activeOutfit = initial.activeOutfit || 'default';
    this.boatOwned = Boolean(initial.boatOwned);
    this.cb = callbacks;

    this.initRenderer();
    this.initScene();
    this.buildSkyDome();
    this.buildTerrain();
    this.buildOcean();
    this.buildDocksAndBeacons();
    this.buildFrozenLake();
    this.buildAmbientPerimeter();
    this.buildSnowSystem();
    this.buildParticlePool();
    this.buildBulletPool();
    this.initFirstPersonRig();
    this.initHeroAndHome();
    this.ensureBoatSpawned();
    this.buildTitleDiorama();
    this.attachListeners();

    this.lastTime = performance.now();
    this.emitHud();
    this.scheduleNextFrame();
  }

  private detectGpuProfile(): { software: boolean; mobile: boolean } {
    const ua = navigator.userAgent || '';
    const isAndroidOrMobile = /Android|iPhone|iPad|iPod|Mobile|EMUI|HUAWEI/i.test(ua);
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return { software: true, mobile: isAndroidOrMobile };
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      const software = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      const mobile =
        isAndroidOrMobile || /Mali|Kirin|Adreno|PowerVR|Apple GPU/i.test(gpu);
      return { software, mobile };
    } catch {
      return { software: true, mobile: isAndroidOrMobile };
    }
  }

  private initRenderer(): void {
    const profile = this.detectGpuProfile();
    this.isSoftwareGl = profile.software;
    this.isMobileGpu = profile.mobile;

    // Safe WebGL init with explicit fallback for older Android 10 / Huawei WebView
    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl && !this.isMobileGpu,
        powerPreference: this.isMobileGpu ? 'default' : 'high-performance',
        failIfMajorPerformanceCaveat: false,
      });
    } catch {
      const fallbackCanvas = document.createElement('canvas');
      const ctx = fallbackCanvas.getContext('webgl') || fallbackCanvas.getContext('experimental-webgl');
      if (!ctx) throw new Error('WebGL غير مدعوم على هذا المتصفح');
      this.renderer = new THREE.WebGLRenderer({
        canvas: fallbackCanvas,
        context: ctx as WebGLRenderingContext,
        antialias: false,
      });
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl
        ? 1
        : this.isMobileGpu
        ? Math.min(window.devicePixelRatio || 1, 1.5)
        : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      Math.max(1, this.container.clientWidth || window.innerWidth || 1280),
      Math.max(1, this.container.clientHeight || window.innerHeight || 720)
    );
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);
  }

  private initScene(): void {
    this.scene = new THREE.Scene();
    this.scene.background = this.currentSky.clone();
    this.fog = new THREE.FogExp2(this.currentSky.getHex(), 0.0038);
    this.scene.fog = this.fog;

    // Guard PMREMGenerator so older Mali-G51 / Android 10 WebViews never fail during boot
    if (!this.isSoftwareGl) {
      try {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
      } catch {
        // Safe fallback using hemisphere + directional lighting only
      }
    }

    const w = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight || 720);
    this.camera = new THREE.PerspectiveCamera(56, w / h, 0.08, 520);
    this.camera.position.set(8, 7.5, 16);
    this.scene.add(this.camera);

    // Cool glacier blue sky vs snow bounce creates crisp shadow color contrast
    this.hemiLight = new THREE.HemisphereLight(0x90c0ec, 0x4c6684, 0.68);
    this.scene.add(this.hemiLight);

    // Warm golden low-angle arctic sun key casting prominent crisp shadows
    this.sunLight = new THREE.DirectionalLight(0xffdfa8, 2.35);
    this.sunLight.position.set(32, 24, 18);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const shadowSize = this.isMobileGpu ? 1024 : 2048;
    this.sunLight.shadow.mapSize.width = shadowSize;
    this.sunLight.shadow.mapSize.height = shadowSize;
    this.sunLight.shadow.radius = this.isMobileGpu ? 2.0 : 2.6;
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 115;
    const d = this.isMobileGpu ? 28 : 32;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.028;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.6);
    rim.position.set(-28, 16, -32);
    this.scene.add(rim);

    this.muzzleLight = new THREE.PointLight(0xfde047, 0, 12, 2);
    this.scene.add(this.muzzleLight);

    const maxAniso = this.isMobileGpu ? 4 : this.renderer.capabilities.getMaxAnisotropy();
    this.tex = createProceduralTextures(maxAniso);
    this.mats = createMaterialLibrary(this.tex, this.isSoftwareGl || this.isMobileGpu);

    this.scene.add(this.worldGroup);
    this.scene.add(this.dynamicGroup);
    this.scene.add(this.defenseGroup);
    this.scene.add(this.remoteGroup);
  }

  private buildSkyDome(): void {
    this.skyUniforms = {
      uZenithColor: { value: new THREE.Color(0x163d6e) },
      uHorizonColor: { value: new THREE.Color(0xcce2f6) },
      uSunColor: { value: new THREE.Color(0xffe6b3) },
      uSunDir: { value: new THREE.Vector3(32, 24, 18).normalize() },
      uStorm: { value: 0 },
      uTime: { value: 0 },
    };
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform float uStorm;
        uniform float uTime;
        varying vec3 vWorldDir;
        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 clearCol = mix(uHorizonColor, uZenithColor, pow(h, 0.54));
          vec3 stormCol = mix(vec3(0.42, 0.50, 0.59), vec3(0.20, 0.26, 0.34), pow(h, 0.65));
          vec3 col = mix(clearCol, stormCol, uStorm);

          // Procedural drifting arctic cloud bands
          if (h > 0.04) {
            vec2 uv = dir.xz / (h + 0.28);
            float c1 = sin(uv.x * 2.2 + uTime * 0.05) * cos(uv.y * 2.6 - uTime * 0.03);
            float c2 = sin(uv.x * 5.0 - uv.y * 3.1 + uTime * 0.07) * 0.5;
            float cloud = smoothstep(0.18, 0.85, c1 + c2) * smoothstep(0.04, 0.25, h) * (1.0 - smoothstep(0.75, 1.0, h));
            vec3 cloudCol = mix(vec3(0.95, 0.97, 1.0), vec3(0.62, 0.69, 0.77), uStorm);
            col = mix(col, cloudCol, cloud * (0.28 + uStorm * 0.22));
          }

          // Subtle polar aurora shimmer high in clear twilight sky
          float auroraBand = smoothstep(0.18, 0.45, h) * (1.0 - smoothstep(0.48, 0.82, h));
          float wave = sin(dir.x * 5.5 + uTime * 0.22) * sin(dir.z * 4.0 - uTime * 0.16);
          float aurora = auroraBand * smoothstep(0.25, 0.92, wave) * (1.0 - uStorm);
          col += mix(vec3(0.08, 0.85, 0.62), vec3(0.22, 0.58, 0.95), h) * aurora * 0.18;

          // Warm low-angle sun disc + atmospheric scattering halo
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float halo = pow(sunDot, 10.0) * 0.36 + pow(sunDot, 190.0) * 1.2;
          col += uSunColor * halo * (1.0 - uStorm * 0.84);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(420, 28, 18), skyMat);
    this.skyDome.frustumCulled = false;
    this.scene.add(this.skyDome);
  }

  private buildFrozenLake(): void {
    const lakeGroup = new THREE.Group();
    const surfaceGeo = new THREE.CircleGeometry(ICE_LAKE_SPOT.radius, 40);
    surfaceGeo.rotateX(-Math.PI / 2);
    const surface = new THREE.Mesh(surfaceGeo, this.mats.iceLake);
    surface.position.set(ICE_LAKE_SPOT.x, 0.04, ICE_LAKE_SPOT.z);
    surface.receiveShadow = true;
    lakeGroup.add(surface);

    // Scenic frost boulders and translucent ice crystals framing the shoreline
    const rimCount = 10;
    for (let i = 0; i < rimCount; i++) {
      const ang = (i / rimCount) * Math.PI * 2 + 0.35;
      const dist = ICE_LAKE_SPOT.radius + 0.8 + (i % 2) * 0.9;
      const rx = ICE_LAKE_SPOT.x + Math.cos(ang) * dist;
      const rz = ICE_LAKE_SPOT.z + Math.sin(ang) * dist;
      const ry = groundHeightAt(rx, rz);
      if (i % 3 === 0) {
        const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.45, 5), this.mats.iceCrystal);
        crystal.position.set(rx, ry + 0.55, rz);
        crystal.rotation.set(0.18, ang, (i % 2 === 0 ? 1 : -1) * 0.22);
        crystal.castShadow = true;
        lakeGroup.add(crystal);
      } else {
        const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), this.mats.rock);
        boulder.scale.set(1.25, 0.58, 1.0);
        boulder.position.set(rx, ry + 0.16, rz);
        boulder.rotation.set(0.1, ang, 0.15);
        boulder.castShadow = true;
        boulder.receiveShadow = true;
        lakeGroup.add(boulder);
      }
    }

    this.worldGroup.add(lakeGroup);
  }

  private initFirstPersonRig(): void {
    this.fpGroup.visible = false;
    this.fpGroup.position.set(0.32, -0.28, -0.52);
    this.fpToolHolder.rotation.y = Math.PI;
    this.fpGroup.add(this.fpToolHolder);

    const toolIds: ToolId[] = ['axe', 'pickaxe', 'spear', 'hammer', 'smg', 'rifle', 'lmg'];
    const map = {} as Record<ToolId, THREE.Group>;
    for (const id of toolIds) {
      const m = createToolMesh(id, this.mats);
      m.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = false;
          obj.receiveShadow = false;
        }
      });
      m.visible = id === this.activeTool;
      this.fpToolHolder.add(m);
      map[id] = m;
    }
    this.fpTools = map;

    this.fpMuzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    this.fpMuzzleFlash.position.set(0, 0.06, -0.78);
    this.fpMuzzleFlash.visible = false;
    this.fpGroup.add(this.fpMuzzleFlash);

    this.camera.add(this.fpGroup);
  }

  private syncFirstPersonTool(): void {
    if (!this.fpTools) return;
    (Object.keys(this.fpTools) as ToolId[]).forEach((k) => {
      this.fpTools[k].visible = k === this.activeTool;
    });
  }

  private buildTerrain(): void {
    const segs = 104;
    const size = WORLD_VISUAL_RADIUS * 2;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, groundHeightAt(x, z));
    }
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, this.mats.snowGround);
    ground.receiveShadow = true;
    this.worldGroup.add(ground);
  }

  private buildOcean(): void {
    const oceanGeo = new THREE.PlaneGeometry(680, 680, 18, 18);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0f4c75,
      emissive: 0x07263d,
      emissiveIntensity: 0.35,
      roughness: 0.24,
      metalness: 0.22,
      transparent: true,
      opacity: 0.9,
    });
    this.oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    this.oceanMesh.position.y = OCEAN_LEVEL;
    this.oceanMesh.receiveShadow = true;
    this.worldGroup.add(this.oceanMesh);
  }

  private buildDocksAndBeacons(): void {
    // Mainland harbor wooden pier facing the eastern channel
    const mainDock = buildWoodenDock(this.mats, 15.5);
    mainDock.position.set(MAINLAND_DOCK.shoreX, OCEAN_LEVEL + 0.15, MAINLAND_DOCK.shoreZ);
    mainDock.rotation.y = -MAINLAND_DOCK.angle;
    this.worldGroup.add(mainDock);

    // Subtle harbor marker beacon next to mainland dock so players spot the pier easily
    const harborBeacon = buildIslandBeacon(this.mats, 0xfbbf24);
    harborBeacon.position.set(
      MAINLAND_DOCK.shoreX - 1.5,
      groundHeightAt(MAINLAND_DOCK.shoreX - 1.5, MAINLAND_DOCK.shoreZ - 4.4),
      MAINLAND_DOCK.shoreZ - 4.4
    );
    harborBeacon.scale.setScalar(0.82);
    this.worldGroup.add(harborBeacon);

    // Docks & glowing colored beacons on every outer arctic island
    OUTER_ISLANDS.forEach((isl) => {
      const dockShoreX = isl.x + Math.cos(isl.dockAngle) * (isl.radius - 5);
      const dockShoreZ = isl.z + Math.sin(isl.dockAngle) * (isl.radius - 5);
      const dock = buildWoodenDock(this.mats, 12.5);
      dock.position.set(dockShoreX, OCEAN_LEVEL + 0.15, dockShoreZ);
      dock.rotation.y = -isl.dockAngle;
      this.worldGroup.add(dock);

      const bx = isl.x + Math.cos(isl.dockAngle + 0.35) * (isl.radius - 7);
      const bz = isl.z + Math.sin(isl.dockAngle + 0.35) * (isl.radius - 7);
      const beacon = buildIslandBeacon(this.mats, isl.bannerColor);
      beacon.position.set(bx, groundHeightAt(bx, bz), bz);
      this.worldGroup.add(beacon);
    });
  }

  private ensureBoatSpawned(): void {
    if (!this.boatOwned) {
      if (this.boatRig) {
        this.scene.remove(this.boatRig.root);
        this.boatRig = null;
      }
      return;
    }
    if (!this.boatRig) {
      this.boatRig = buildArcticBoat(this.mats);
      this.scene.add(this.boatRig.root);
    }
    this.boatRig.root.position.set(this.boatX, OCEAN_LEVEL + 0.08, this.boatZ);
    this.boatRig.root.rotation.y = this.boatRotY;
    this.boatRig.root.visible = true;
  }

  private buildAmbientPerimeter(): void {
    // Distant scenic icebergs floating in the outer ocean horizon (never blocking islands or docks)
    const bergGeo = new THREE.ConeGeometry(8.5, 16, 6);
    const bergCount = 26;
    const bergs = new THREE.InstancedMesh(bergGeo, this.mats.iceCrystal, bergCount);
    for (let i = 0; i < bergCount; i++) {
      const ang = (i / bergCount) * Math.PI * 2 + 0.12;
      const dist = 205 + (i % 4) * 16;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      _dummy.position.set(x, OCEAN_LEVEL + 2.8 + (i % 3) * 1.4, z);
      _dummy.rotation.set((i % 2) * 0.08, i * 1.1, ((i + 1) % 2) * 0.06);
      const s = 0.8 + (i % 5) * 0.28;
      _dummy.scale.set(s * 1.35, s * 0.9, s * 1.15);
      _dummy.updateMatrix();
      bergs.setMatrixAt(i, _dummy.matrix);
    }
    bergs.instanceMatrix.needsUpdate = true;
    bergs.computeBoundingSphere();
    this.worldGroup.add(bergs);

    // Coastal rocks framing parts of mainland beach (wide clear opening around harbor dock)
    const rockGeo = new THREE.DodecahedronGeometry(2.6, 0);
    const coastalPts: Array<{ x: number; z: number; s: number }> = [];
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2;
      const diff = Math.abs(Math.atan2(Math.sin(ang - MAINLAND_DOCK.angle), Math.cos(ang - MAINLAND_DOCK.angle)));
      if (diff < 0.34) continue; // Keep harbor entrance wide open
      const dist = MAINLAND_SHORE_RADIUS - 3.5 + (i % 3) * 1.8;
      coastalPts.push({ x: Math.cos(ang) * dist, z: Math.sin(ang) * dist, s: 0.72 + (i % 3) * 0.28 });
    }
    const rocks = new THREE.InstancedMesh(rockGeo, this.mats.rock, coastalPts.length);
    coastalPts.forEach((pt, idx) => {
      _dummy.position.set(pt.x, Math.max(OCEAN_LEVEL - 0.1, groundHeightAt(pt.x, pt.z)) + 0.2, pt.z);
      _dummy.rotation.set(idx * 0.4, idx * 0.9, idx * 0.2);
      _dummy.scale.set(pt.s * 1.25, pt.s * 0.72, pt.s);
      _dummy.updateMatrix();
      rocks.setMatrixAt(idx, _dummy.matrix);
    });
    rocks.instanceMatrix.needsUpdate = true;
    rocks.computeBoundingSphere();
    this.worldGroup.add(rocks);
  }

  private buildSnowSystem(): void {
    const count = 900;
    this.snowPositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 62;
      this.snowPositions[i * 3 + 1] = Math.random() * 24;
      this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 62;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff,
      map: this.tex.snowflakeSprite,
      alphaTest: 0.05,
      size: 0.34,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.snowPoints = new THREE.Points(geo, mat);
    this.snowPoints.frustumCulled = false;
    this.scene.add(this.snowPoints);
  }

  private buildParticlePool(): void {
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.65,
      metalness: 0.1,
    });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, this.MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 0,
        color: new THREE.Color(0xffffff),
        gravity: 9.8,
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);
  }

  private buildBulletPool(): void {
    const geo = new THREE.BoxGeometry(0.12, 0.12, 0.72);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.bulletMesh = new THREE.InstancedMesh(geo, mat, this.MAX_BULLETS);
    this.bulletMesh.frustumCulled = false;
    this.bulletMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.MAX_BULLETS; i++) {
      this.bullets.push({
        active: false,
        fromPlayer: false,
        fromEnemy: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        damage: 0,
        life: 0,
        color: new THREE.Color(0xfde047),
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.bulletMesh.setMatrixAt(i, _dummy.matrix);
      this.bulletMesh.setColorAt(i, _color.setHex(0xfde047));
    }
    this.bulletMesh.instanceMatrix.needsUpdate = true;
    if (this.bulletMesh.instanceColor) this.bulletMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.bulletMesh);
  }

  private spawnBullet(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    speed: number,
    damage: number,
    colorHex: number,
    fromPlayer: boolean,
    fromEnemy = false
  ): void {
    const len = Math.max(0.01, Math.hypot(dirX, dirZ));
    const nx = dirX / len;
    const nz = dirZ / len;
    for (let i = 0; i < this.MAX_BULLETS; i++) {
      const b = this.bullets[i];
      if (!b.active) {
        b.active = true;
        b.fromPlayer = fromPlayer;
        b.fromEnemy = fromEnemy;
        b.x = x;
        b.y = y;
        b.z = z;
        b.vx = nx * speed;
        b.vy = 0;
        b.vz = nz * speed;
        b.damage = damage;
        b.life = 0.9;
        b.color.setHex(colorHex);
        break;
      }
    }
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count = 10,
    speed = 4.2,
    gravity = 9.5,
    size = 0.9
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.MAX_PARTICLES && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x + (Math.random() - 0.5) * 0.4;
        p.y = y + Math.random() * 0.4;
        p.z = z + (Math.random() - 0.5) * 0.4;
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.35 + Math.random() * 0.85) * speed;
        p.vx = Math.cos(ang) * spd;
        p.vy = 1.6 + Math.random() * speed * 0.9;
        p.vz = Math.sin(ang) * spd;
        p.life = 0.45 + Math.random() * 0.4;
        p.maxLife = p.life;
        p.size = size * (0.65 + Math.random() * 0.7);
        p.color.setHex(colorHex);
        p.gravity = gravity;
        spawned++;
      }
    }
  }

  private initHeroAndHome(): void {
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
    }
    this.playerRig = buildHumanCharacter(this.mats, this.gender, undefined, false);
    this.playerRig.setOutfit(this.activeOutfit, this.gender);
    this.playerRig.setAppearance(this.appearance, this.activeOutfit);
    this.playerRig.setTool(this.activeTool);
    this.playerRig.root.position.set(
      this.playerX,
      groundHeightAt(this.playerX, this.playerZ),
      this.playerZ
    );
    this.scene.add(this.playerRig.root);

    if (this.homeShelter) {
      this.scene.remove(this.homeShelter.root);
    }
    this.homeShelter = buildShelterStructure(this.mats, 0x10b981, true);
    this.homeShelter.root.position.set(
      HOME_PLOT.x,
      groundHeightAt(HOME_PLOT.x, HOME_PLOT.z),
      HOME_PLOT.z
    );
    this.homeShelter.applyStage(this.shelterStage);
    this.scene.add(this.homeShelter.root);

    if (this.wallRig) {
      this.scene.remove(this.wallRig.root);
    }
    this.wallRig = buildDestructibleWallRing(this.mats);
    this.wallRig.root.position.set(HOME_PLOT.x, groundHeightAt(HOME_PLOT.x, HOME_PLOT.z), HOME_PLOT.z);
    this.wallRig.root.visible = this.wallBuilt && this.wallHp > 0;
    this.wallRig.applyHealthRatio(this.wallHp / this.wallMaxHp);
    this.scene.add(this.wallRig.root);
  }

  private clearDefenses(): void {
    while (this.defenseGroup.children.length > 0) {
      this.defenseGroup.remove(this.defenseGroup.children[0]);
    }
    this.soldiers = [];
    this.turrets = [];
  }

  private rebuildDefenseVisuals(): void {
    const sCount = this.soldiers.length;
    const tCount = this.turrets.length;
    this.clearDefenses();
    for (let i = 0; i < sCount; i++) this.spawnSoldierMesh(i);
    for (let i = 0; i < tCount; i++) this.spawnTurretMesh(i);
    if (this.wallRig) {
      this.wallRig.root.visible = this.wallBuilt && this.wallHp > 0;
      this.wallRig.applyHealthRatio(this.wallHp / this.wallMaxHp);
    }
  }

  private spawnSoldierMesh(index: number): void {
    const ang = (index / Math.max(1, DEFENSE_PRICES.maxSoldiers)) * Math.PI * 2 + 0.4;
    const x = Math.cos(ang) * 5.8;
    const z = Math.sin(ang) * 5.8;
    const rig = buildHumanCharacter(this.mats, index % 2 === 0 ? 'male' : 'female', 0x166534, false);
    rig.setTool('rifle');
    rig.root.position.set(x, groundHeightAt(x, z), z);
    this.defenseGroup.add(rig.root);
    this.soldiers.push({
      id: this.nextId++,
      rig,
      x,
      z,
      rotY: 0,
      hp: 105,
      maxHp: 105,
      hitFlash: 0,
      dead: false,
      respawnTimer: 0,
      patrolAngle: ang,
      fireCooldown: 0.35,
      animPhase: Math.random() * 5,
    });
  }

  private spawnTurretMesh(index: number): void {
    const spots: [number, number][] = [
      [-5.6, -4.6],
      [5.6, -4.6],
    ];
    const [tx, tz] = spots[index % spots.length];
    const rig = buildMachineGunTurret(this.mats);
    rig.root.position.set(tx, groundHeightAt(tx, tz), tz);
    this.defenseGroup.add(rig.root);
    this.turrets.push({
      id: this.nextId++,
      rig,
      x: tx,
      z: tz,
      fireCooldown: 0.25,
      flashTimer: 0,
    });
  }

  private buildTitleDiorama(): void {
    this.clearDynamicEntities();
    this.homeShelter.applyStage(4);
    this.playerX = -1.6;
    this.playerZ = 5.4;
    this.playerRotY = 0.38;
    this.playerRig.root.position.set(
      this.playerX,
      groundHeightAt(this.playerX, this.playerZ),
      this.playerZ
    );
    this.playerRig.root.rotation.y = this.playerRotY;

    const decorSpots: Array<{ kind: 'tree' | 'rock'; x: number; z: number; s: number }> = [
      { kind: 'tree', x: -7.5, z: -2.2, s: 1.15 },
      { kind: 'tree', x: -9.8, z: 3.5, s: 0.95 },
      { kind: 'tree', x: 7.8, z: -3.6, s: 1.25 },
      { kind: 'tree', x: 10.2, z: 2.8, s: 0.92 },
      { kind: 'tree', x: 0.8, z: -9.2, s: 1.2 },
      { kind: 'rock', x: 5.8, z: 5.2, s: 0.85 },
      { kind: 'rock', x: -6.2, z: 6.1, s: 0.78 },
    ];
    decorSpots.forEach((d) => {
      const m = d.kind === 'tree' ? buildSnowyPine(this.mats, d.s) : buildRockNode(this.mats, d.s);
      m.position.set(d.x, groundHeightAt(d.x, d.z), d.z);
      m.rotation.y = d.x * 0.7;
      this.dynamicGroup.add(m);
    });
  }

  private clearDynamicEntities(): void {
    while (this.dynamicGroup.children.length > 0) {
      this.dynamicGroup.remove(this.dynamicGroup.children[0]);
    }
    this.nodes = [];
    this.enemies = [];
    this.rivals = [];
    this.enemySoldiers = [];
    this.callouts = [];
  }

  private populateLevelWorld(level: number): void {
    this.clearDynamicEntities();
    const goal = getLevelGoal(level);
    this.raidTimer = goal.raidIntervalSec;

    for (let i = 0; i < goal.rivalsCount; i++) {
      const plot = RIVAL_PLOTS[i % RIVAL_PLOTS.length];
      const info = DEFAULT_RIVAL_NAMES[(i + level - 1) % DEFAULT_RIVAL_NAMES.length];
      const rivalStage = Math.min(5, Math.max(2, 1 + Math.ceil((level + i) * 0.85)));
      const shelterRig = buildShelterStructure(this.mats, info.banner, false);
      shelterRig.root.position.set(plot.x, groundHeightAt(plot.x, plot.z), plot.z);
      shelterRig.root.rotation.y = Math.atan2(-plot.x, -plot.z);
      shelterRig.applyStage(rivalStage);
      this.dynamicGroup.add(shelterRig.root);

      const guardX = plot.x + (plot.x > 0 ? -4.2 : 4.2);
      const guardZ = plot.z + (plot.z > 0 ? -4.2 : 4.2);
      const guardRig = buildHumanCharacter(this.mats, info.gender, info.banner, true);
      guardRig.setTool('rifle');
      guardRig.root.position.set(guardX, groundHeightAt(guardX, guardZ), guardZ);
      this.dynamicGroup.add(guardRig.root);

      const maxBaseHp = 125 + level * 48 + rivalStage * 22;
      const guardMaxHp = 75 + level * 28;
      const rivalId = `rival_${level}_${i}`;

      this.rivals.push({
        id: rivalId,
        name: info.name,
        gender: info.gender,
        x: plot.x,
        z: plot.z,
        stage: rivalStage,
        hp: maxBaseHp,
        maxHp: maxBaseHp,
        captured: false,
        shelterRig,
        guardRig,
        guardX,
        guardZ,
        guardRotY: 0,
        guardHp: guardMaxHp,
        guardMaxHp,
        guardAlive: true,
        guardState: 'patrol',
        guardTimer: 1.5,
        guardCooldown: 0,
        guardHitFlash: 0,
        guardSwing: 0,
        guardAnimPhase: Math.random() * 6,
        bannerColor: info.banner,
        isIsland: false,
      });

      // Spawn rival faction enemy soldiers armed with rifles to battle player & player's soldiers!
      for (let s = 0; s < goal.enemySoldiersPerBase; s++) {
        const sang = (s / Math.max(1, goal.enemySoldiersPerBase)) * Math.PI * 2 + i;
        const sx = plot.x + Math.cos(sang) * 6.4;
        const sz = plot.z + Math.sin(sang) * 6.4;
        const sRig = buildHumanCharacter(this.mats, s % 2 === 0 ? 'male' : 'female', info.banner, true);
        sRig.setTool(level >= 3 && s === 0 ? 'lmg' : 'rifle');
        sRig.root.position.set(sx, groundHeightAt(sx, sz), sz);
        this.dynamicGroup.add(sRig.root);
        const sHp = 58 + level * 18;
        this.enemySoldiers.push({
          id: this.nextId++,
          rivalId,
          rig: sRig,
          x: sx,
          z: sz,
          homeX: plot.x,
          homeZ: plot.z,
          rotY: Math.atan2(-sx, -sz),
          hp: sHp,
          maxHp: sHp,
          hitFlash: 0,
          fireCooldown: 0.7 + Math.random() * 0.8,
          animPhase: Math.random() * 5,
          raiding: false,
          dead: false,
          damage: 6 + level * 2.2,
        });
      }
    }

    // Spawn 1 elite rival stronghold on each of the 3 outer arctic islands!
    OUTER_ISLANDS.forEach((isl, idx) => {
      const islandStage = Math.min(5, Math.max(3, 2 + Math.ceil(level * 0.6)));
      const shelterRig = buildShelterStructure(this.mats, isl.bannerColor, false);
      shelterRig.root.position.set(isl.x, groundHeightAt(isl.x, isl.z), isl.z);
      shelterRig.root.rotation.y = isl.dockAngle + Math.PI * 0.5;
      shelterRig.applyStage(islandStage);
      this.dynamicGroup.add(shelterRig.root);

      const guardX = isl.x + Math.cos(isl.dockAngle) * 4.5;
      const guardZ = isl.z + Math.sin(isl.dockAngle) * 4.5;
      const guardRig = buildHumanCharacter(this.mats, isl.rivalGender, isl.bannerColor, true);
      guardRig.setTool('lmg');
      guardRig.root.position.set(guardX, groundHeightAt(guardX, guardZ), guardZ);
      this.dynamicGroup.add(guardRig.root);

      const maxBaseHp = 220 + level * 60 + idx * 35;
      const guardMaxHp = 115 + level * 32;
      const rivalId = `island_${isl.id}_${level}`;

      this.rivals.push({
        id: rivalId,
        name: isl.rivalNameAr,
        gender: isl.rivalGender,
        x: isl.x,
        z: isl.z,
        stage: islandStage,
        hp: maxBaseHp,
        maxHp: maxBaseHp,
        captured: false,
        shelterRig,
        guardRig,
        guardX,
        guardZ,
        guardRotY: isl.dockAngle,
        guardHp: guardMaxHp,
        guardMaxHp,
        guardAlive: true,
        guardState: 'patrol',
        guardTimer: 1.5,
        guardCooldown: 0,
        guardHitFlash: 0,
        guardSwing: 0,
        guardAnimPhase: Math.random() * 6,
        bannerColor: isl.bannerColor,
        isIsland: true,
        islandId: isl.id,
      });

      // 2 island defenders guarding the stronghold
      for (let s = 0; s < 2; s++) {
        const sang = isl.dockAngle + (s === 0 ? 0.8 : -0.8);
        const sx = isl.x + Math.cos(sang) * 7.2;
        const sz = isl.z + Math.sin(sang) * 7.2;
        const sRig = buildHumanCharacter(this.mats, s % 2 === 0 ? 'male' : 'female', isl.bannerColor, true);
        sRig.setTool('rifle');
        sRig.root.position.set(sx, groundHeightAt(sx, sz), sz);
        this.dynamicGroup.add(sRig.root);
        const sHp = 78 + level * 20;
        this.enemySoldiers.push({
          id: this.nextId++,
          rivalId,
          rig: sRig,
          x: sx,
          z: sz,
          homeX: isl.x,
          homeZ: isl.z,
          rotY: isl.dockAngle,
          hp: sHp,
          maxHp: sHp,
          hitFlash: 0,
          fireCooldown: 0.7 + Math.random() * 0.6,
          animPhase: Math.random() * 5,
          raiding: false,
          dead: false,
          damage: 8 + level * 2.5,
        });
      }

      // Rich loot crate waiting on every outer island
      const cx = isl.x - Math.cos(isl.dockAngle) * 10.5;
      const cz = isl.z - Math.sin(isl.dockAngle) * 10.5;
      const cMesh = buildSupplyCrate(this.mats);
      cMesh.position.set(cx, groundHeightAt(cx, cz), cz);
      cMesh.rotation.y = Math.random() * Math.PI * 2;
      this.dynamicGroup.add(cMesh);
      this.nodes.push({
        id: this.nextId++,
        kind: 'crate',
        x: cx,
        z: cz,
        hp: 18,
        maxHp: 18,
        mesh: cMesh,
        depleted: false,
        respawnTimer: 0,
        shakeTimer: 0,
        radius: 0.95,
      });

      // Polar bear guardian patrolling outer island perimeter
      const bearX = isl.x + Math.cos(isl.dockAngle + 1.8) * 14;
      const bearZ = isl.z + Math.sin(isl.dockAngle + 1.8) * 14;
      const bearRig = buildPolarBear(this.mats);
      bearRig.root.position.set(bearX, groundHeightAt(bearX, bearZ), bearZ);
      this.dynamicGroup.add(bearRig.root);
      const bHp = 135 + level * 28;
      this.enemies.push({
        id: this.nextId++,
        kind: 'bear',
        x: bearX,
        z: bearZ,
        vx: 0,
        vz: 0,
        rotY: Math.random() * Math.PI * 2,
        hp: bHp,
        maxHp: bHp,
        damage: 21 + level * 3.5,
        speed: 3.8 + Math.min(1.2, level * 0.15),
        homeX: bearX,
        homeZ: bearZ,
        rig: bearRig,
        state: 'patrol',
        stateTimer: 2 + Math.random() * 2,
        attackCooldown: 0,
        hitFlash: 0,
        animPhase: Math.random() * 6,
        dead: false,
        respawnTimer: 0,
        radius: 1.35,
      });

      // Sparse scenic pine trees on each outer island
      for (let t = 0; t < 5; t++) {
        const tang = isl.dockAngle + Math.PI * 0.45 + (t / 5) * Math.PI * 1.1;
        const tdist = 12 + (t % 2) * 5.2;
        const tx = isl.x + Math.cos(tang) * tdist;
        const tz = isl.z + Math.sin(tang) * tdist;
        if (!isOnWalkableLand(tx, tz)) continue;
        const tMesh = buildSnowyPine(this.mats, 0.9 + (t % 3) * 0.18);
        tMesh.position.set(tx, groundHeightAt(tx, tz), tz);
        tMesh.rotation.y = Math.random() * Math.PI * 2;
        this.dynamicGroup.add(tMesh);
        this.nodes.push({
          id: this.nextId++,
          kind: 'tree',
          x: tx,
          z: tz,
          hp: 40,
          maxHp: 40,
          mesh: tMesh,
          depleted: false,
          respawnTimer: 0,
          shakeTimer: 0,
          radius: 1.15,
        });
      }
    });

    const isClearOfPlots = (x: number, z: number, minPad = 10.5): boolean => {
      if (!isOnWalkableLand(x, z)) return false;
      if (Math.hypot(x - HOME_PLOT.x, z - HOME_PLOT.z) < minPad + 2.5) return false;
      if (Math.hypot(x - ICE_LAKE_SPOT.x, z - ICE_LAKE_SPOT.z) < ICE_LAKE_SPOT.radius + 3.5) return false;
      if (Math.hypot(x - MAINLAND_DOCK.shoreX, z - MAINLAND_DOCK.shoreZ) < 10.5) return false;
      for (const p of RIVAL_PLOTS) {
        if (Math.hypot(x - p.x, z - p.z) < minPad) return false;
      }
      return true;
    };

    let placedTrees = 0;
    for (let attempt = 0; attempt < 260 && placedTrees < 38; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 13 + Math.random() * (WORLD_PLAY_RADIUS - 19);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      if (!isClearOfPlots(x, z, 10.0)) continue;
      if (this.nodes.some((n) => Math.hypot(n.x - x, n.z - z) < 6.5)) continue;
      const scale = 0.85 + Math.random() * 0.45;
      const mesh = buildSnowyPine(this.mats, scale);
      mesh.position.set(x, groundHeightAt(x, z), z);
      mesh.rotation.y = Math.random() * Math.PI * 2;
      this.dynamicGroup.add(mesh);
      this.nodes.push({
        id: this.nextId++,
        kind: 'tree',
        x,
        z,
        hp: 40,
        maxHp: 40,
        mesh,
        depleted: false,
        respawnTimer: 0,
        shakeTimer: 0,
        radius: 1.15,
      });
      placedTrees++;
    }

    let placedRocks = 0;
    for (let attempt = 0; attempt < 220 && placedRocks < 24; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 13 + Math.random() * (WORLD_PLAY_RADIUS - 19);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      if (!isClearOfPlots(x, z, 10.0)) continue;
      if (this.nodes.some((n) => Math.hypot(n.x - x, n.z - z) < 6.2)) continue;
      const scale = 0.82 + Math.random() * 0.42;
      const mesh = buildRockNode(this.mats, scale);
      mesh.position.set(x, groundHeightAt(x, z), z);
      mesh.rotation.y = Math.random() * Math.PI * 2;
      this.dynamicGroup.add(mesh);
      this.nodes.push({
        id: this.nextId++,
        kind: 'rock',
        x,
        z,
        hp: 50,
        maxHp: 50,
        mesh,
        depleted: false,
        respawnTimer: 0,
        shakeTimer: 0,
        radius: 1.35,
      });
      placedRocks++;
    }

    for (let i = 0; i < 8; i++) {
      let x = 0;
      let z = 0;
      for (let attempt = 0; attempt < 60; attempt++) {
        const ang = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const dist = 18 + Math.random() * 44;
        x = Math.cos(ang) * dist;
        z = Math.sin(ang) * dist;
        if (isClearOfPlots(x, z, 10.0)) break;
      }
      const mesh = buildSupplyCrate(this.mats);
      mesh.position.set(x, groundHeightAt(x, z), z);
      mesh.rotation.y = Math.random() * Math.PI * 2;
      this.dynamicGroup.add(mesh);
      this.nodes.push({
        id: this.nextId++,
        kind: 'crate',
        x,
        z,
        hp: 18,
        maxHp: 18,
        mesh,
        depleted: false,
        respawnTimer: 0,
        shakeTimer: 0,
        radius: 0.95,
      });
    }

    for (let i = 0; i < goal.wolvesCount; i++) {
      const ang = (i / goal.wolvesCount) * Math.PI * 2 + 0.4;
      const dist = 24 + Math.random() * 34;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const rig = buildWolf(this.mats);
      rig.root.position.set(x, groundHeightAt(x, z), z);
      this.dynamicGroup.add(rig.root);
      const maxHp = 45 + level * 14;
      this.enemies.push({
        id: this.nextId++,
        kind: 'wolf',
        x,
        z,
        vx: 0,
        vz: 0,
        rotY: Math.random() * Math.PI * 2,
        hp: maxHp,
        maxHp,
        damage: 9 + level * 2.5,
        speed: 5.1 + Math.min(1.8, level * 0.2),
        homeX: x,
        homeZ: z,
        rig,
        state: 'patrol',
        stateTimer: 1.5 + Math.random() * 2,
        attackCooldown: 0,
        hitFlash: 0,
        animPhase: Math.random() * 6,
        dead: false,
        respawnTimer: 0,
        radius: 0.9,
      });
    }

    for (let i = 0; i < goal.bearsCount; i++) {
      const ang = (i / Math.max(1, goal.bearsCount)) * Math.PI * 2 + 1.1;
      const dist = 32 + Math.random() * 28;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const rig = buildPolarBear(this.mats);
      rig.root.position.set(x, groundHeightAt(x, z), z);
      this.dynamicGroup.add(rig.root);
      const maxHp = 115 + level * 28;
      this.enemies.push({
        id: this.nextId++,
        kind: 'bear',
        x,
        z,
        vx: 0,
        vz: 0,
        rotY: Math.random() * Math.PI * 2,
        hp: maxHp,
        maxHp,
        damage: 19 + level * 3.5,
        speed: 3.6 + Math.min(1.2, level * 0.15),
        homeX: x,
        homeZ: z,
        rig,
        state: 'patrol',
        stateTimer: 2 + Math.random() * 2,
        attackCooldown: 0,
        hitFlash: 0,
        animPhase: Math.random() * 6,
        dead: false,
        respawnTimer: 0,
        radius: 1.35,
      });
    }
  }

  // Multiplayer Remote Peer Handlers
  public setRemotePeers(peers: RemotePlayerState[]): void {
    const aliveIds = new Set(peers.map((p) => p.id));
    this.remotePeers.forEach((entry, id) => {
      if (!aliveIds.has(id)) {
        this.remoteGroup.remove(entry.rig.root);
        this.remotePeers.delete(id);
      }
    });
    peers.forEach((p) => this.updateRemotePeer(p));
  }

  public updateRemotePeer(peer: RemotePlayerState): void {
    let entry = this.remotePeers.get(peer.id);
    if (!entry) {
      const rig = buildHumanCharacter(this.mats, peer.gender, 0x0284c7, false);
      rig.setOutfit(peer.outfitId, peer.gender);
      rig.setTool(peer.tool);
      this.remoteGroup.add(rig.root);
      entry = { state: peer, rig, animPhase: 0 };
      this.remotePeers.set(peer.id, entry);
    } else {
      if (entry.state.outfitId !== peer.outfitId || entry.state.gender !== peer.gender) {
        entry.rig.setOutfit(peer.outfitId, peer.gender);
      }
      if (entry.state.tool !== peer.tool) {
        entry.rig.setTool(peer.tool);
      }
      entry.state = peer;
    }
  }

  public spawnRemoteShot(shot: {
    x: number;
    y: number;
    z: number;
    dirX: number;
    dirZ: number;
    colorHex: number;
  }): void {
    this.spawnBullet(shot.x, shot.y, shot.z, shot.dirX, shot.dirZ, 42, 0, shot.colorHex, false);
    audio.playGunshot('rifle');
  }

  // Public UI API
  public setCharacterPreview(
    name: string,
    gender: Gender,
    appearance?: CharacterAppearance
  ): void {
    this.playerName = name.trim() || 'طارق';
    if (appearance) {
      this.appearance = { ...appearance };
    }
    const genderChanged = this.gender !== gender;
    if (genderChanged) {
      this.gender = gender;
      this.initHeroAndHome();
      if (this.phase === 'title') {
        this.homeShelter.applyStage(4);
        this.playerRig.root.position.set(
          this.playerX,
          groundHeightAt(this.playerX, this.playerZ),
          this.playerZ
        );
        this.playerRig.root.rotation.y = this.playerRotY;
      }
    } else if (this.playerRig) {
      this.playerRig.setAppearance(this.appearance, this.activeOutfit);
    }
    this.emitHud();
  }

  public startNewGame(
    name: string,
    gender: Gender,
    appearance?: CharacterAppearance
  ): void {
    audio.unlock();
    this.playerName = name.trim() || 'طارق';
    this.gender = gender;
    if (appearance) {
      this.appearance = { ...appearance };
    }
    this.level = 1;
    this.score = 0;
    this.coins = 60;
    this.shelterStage = 0;
    this.wallBuilt = false;
    this.wallHp = 0;
    this.clearDefenses();
    this.upgrades = { weaponLevel: 1, coatLevel: 1, toolLevel: 1 };
    this.resources = { wood: 4, stone: 3, fur: 0, rations: 2 };
    this.activeTool = this.ownedTools.includes('rifle')
      ? 'rifle'
      : this.ownedTools.includes('smg')
      ? 'smg'
      : 'axe';
    this.failReason = null;
    this.startLevel(1, true);
  }

  public startLevel(levelNum: number, resetShelter = false): void {
    audio.unlock();
    this.level = levelNum;
    if (resetShelter) {
      this.shelterStage = 0;
    }
    this.kills = 0;
    this.capturedThisLevel = 0;
    this.maxHp = 100 + (this.upgrades.coatLevel - 1) * 15;
    this.playerHp = this.maxHp;
    this.warmth = this.maxWarmth;
    this.playerX = 0;
    this.playerZ = 6.2;
    this.playerRotY = Math.PI;
    this.inBoat = false;
    this.boatSpeed = 0;
    this.boatX = MAINLAND_DOCK.boatSpawnX;
    this.boatZ = MAINLAND_DOCK.boatSpawnZ;
    this.boatRotY = MAINLAND_DOCK.angle + Math.PI / 2;
    this.cameraYawOffset = 0;
    this.isBlizzard = false;
    this.blizzardIntensity = 0;
    this.stormCycleTimer = Math.max(14, 24 - levelNum * 1.5);
    this.failReason = null;
    this.damageFlash = 0;

    this.initHeroAndHome();
    this.homeShelter.applyStage(this.shelterStage);
    this.rebuildDefenseVisuals();
    this.ensureBoatSpawned();
    this.populateLevelWorld(levelNum);

    this.phase = 'playing';
    this.showToast(`المستوى ${levelNum}: ابنِ مأواك وسيطر على بيوت جزيرتك لفتح المركب!`);
    this.emitHud();
  }

  public nextLevel(): void {
    this.startLevel(this.level + 1, false);
  }

  public continueExploring(): void {
    if (this.phase === 'levelComplete') {
      this.phase = 'playing';
      this.showToast('المركب القطبي متاح في المتجر — أبحِر نحو الجزر البعيدة!');
      this.emitHud();
    }
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.keys.clear();
      this.joyX = 0;
      this.joyY = 0;
      this.actionHeld = false;
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.emitHud();
    }
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.keys.clear();
    this.joyX = 0;
    this.joyY = 0;
    this.actionHeld = false;
    this.initHeroAndHome();
    this.buildTitleDiorama();
    this.emitHud();
  }

  public setTool(tool: ToolId): void {
    if (!this.ownedTools.includes(tool)) return;
    if (this.activeTool === tool) return;
    audio.unlock();
    this.activeTool = tool;
    this.playerRig.setTool(tool);
    this.syncFirstPersonTool();
    this.emitHud();
  }

  public toggleCameraMode(): void {
    audio.unlock();
    this.cameraMode = this.cameraMode === 'third' ? 'first' : 'third';
    if (this.cameraMode === 'first') {
      this.cameraPitch = 0;
      this.cameraYawOffset = this.playerRotY - Math.PI;
      this.showToast('منظور الشخص الأول — اسحب الشاشة للتوجيه');
    } else {
      this.cameraPitch = 0;
      this.cameraYawOffset = 0;
      this.showToast('منظور الشخص الثالث');
    }
    this.syncFirstPersonTool();
    this.emitHud();
  }

  public setJoystick(dx: number, dy: number): void {
    this.joyX = dx;
    this.joyY = dy;
  }

  public setActionHeld(held: boolean): void {
    this.actionHeld = held;
    if (held) this.triggerPrimaryAction();
  }

  public toggleMute(): void {
    audio.unlock();
    audio.toggleMute();
    this.emitHud();
  }

  public toggleMusicMute(): void {
    audio.unlock();
    audio.toggleMusicMute();
    this.emitHud();
  }

  public cycleMusicTrack(): void {
    const next = audio.cycleMusicTrack();
    const names: Record<MusicTrackId, string> = {
      explore: 'موسيقى: القطب الهادئ',
      combat: 'موسيقى: معركة الجنود',
      storm: 'موسيقى: غضب العاصفة',
      assault: 'موسيقى: زحف الحرب الملحمي',
    };
    this.showToast(names[next]);
    this.emitHud();
  }

  public toggleSoldierOrder(): void {
    audio.unlock();
    this.soldierOrder = this.soldierOrder === 'defend' ? 'assault' : 'defend';
    audio.playWarHorn();
    this.showToast(
      this.soldierOrder === 'assault'
        ? 'أمر الجنود: هجوم شامل على الأعداء والمآوي!'
        : 'أمر الجنود: دفاع وتأمين محيط المأوى'
    );
    this.emitHud();
  }

  public eatRation(): void {
    if (this.phase !== 'playing') return;
    if (this.resources.rations <= 0) {
      this.showToast('لا توجد مؤونة كافية');
      return;
    }
    if (this.playerHp >= this.maxHp && this.warmth >= this.maxWarmth - 5) return;
    audio.unlock();
    audio.playHeal();
    this.resources.rations -= 1;
    this.playerHp = Math.min(this.maxHp, this.playerHp + 40);
    this.warmth = Math.min(this.maxWarmth, this.warmth + 25);
    this.addCallout('+40 صحة', '#4ade80', this.playerX, 2.5, this.playerZ);
    this.spawnParticles(this.playerX, 1.4, this.playerZ, 0x4ade80, 12, 2.8, -2.2, 0.75);
    this.emitHud();
  }

  // Shop: Buy Automatic Weapons with POINTS
  public buyAutoWeapon(tool: ToolId): boolean {
    audio.unlock();
    const spec = TOOL_SPECS[tool];
    if (!spec.isGun) return false;
    if (this.ownedTools.includes(tool)) {
      this.setTool(tool);
      return true;
    }
    const cost = spec.pointCost ?? 300;
    if (this.score < cost) {
      this.showToast(`تحتاج ${cost} نقطة لشراء ${spec.name}`);
      return false;
    }
    this.score -= cost;
    this.ownedTools.push(tool);
    this.activeTool = tool;
    this.playerRig.setTool(tool);
    this.syncFirstPersonTool();
    audio.playRecruit();
    this.showToast(`تم شراء وتجهيز ${spec.name}!`);
    this.persistState();
    this.emitHud();
    return true;
  }

  // Shop: Buy / Equip Outfits with POINTS
  public buyOrEquipOutfit(outfitId: string): boolean {
    audio.unlock();
    const spec = OUTFIT_CATALOG.find((o) => o.id === outfitId);
    if (!spec) return false;
    if (!this.ownedOutfits.includes(outfitId)) {
      if (this.score < spec.pointCost) {
        this.showToast(`تحتاج ${spec.pointCost} نقطة لشراء ${spec.name}`);
        return false;
      }
      this.score -= spec.pointCost;
      this.ownedOutfits.push(outfitId);
      audio.playCoin();
      this.showToast(`تم شراء وارتداء ${spec.name}!`);
    }
    this.activeOutfit = outfitId;
    this.playerRig.setOutfit(outfitId, this.gender);
    this.playerRig.setAppearance(this.appearance, outfitId);
    this.persistState();
    this.emitHud();
    return true;
  }

  // Shop: Hire Defending Soldiers (with POINTS)
  public hireSoldier(): boolean {
    audio.unlock();
    if (this.soldiers.length >= DEFENSE_PRICES.maxSoldiers) {
      this.showToast('وصلت للحد الأقصى من الجنود');
      return false;
    }
    const cost = DEFENSE_PRICES.soldierBase + this.soldiers.length * DEFENSE_PRICES.soldierStep;
    if (this.score < cost) {
      this.showToast(`تحتاج ${cost} نقطة لتجنيد حارس`);
      return false;
    }
    this.score -= cost;
    this.spawnSoldierMesh(this.soldiers.length);
    audio.playRecruit();
    this.spawnParticles(HOME_PLOT.x, 1.5, HOME_PLOT.z + 5, 0x34d399, 14, 4.2);
    this.showToast(`انضم جندي حراسة للمأوى (${this.soldiers.length}/${DEFENSE_PRICES.maxSoldiers})`);
    this.emitHud();
    return true;
  }

  // Shop: Build Machine-Gun Turret Tower (with POINTS)
  public buyTurret(): boolean {
    audio.unlock();
    if (this.turrets.length >= DEFENSE_PRICES.maxTurrets) {
      this.showToast('وصلت للحد الأقصى من أبراج الرشاش');
      return false;
    }
    const cost = DEFENSE_PRICES.turretBase + this.turrets.length * DEFENSE_PRICES.turretStep;
    if (this.score < cost) {
      this.showToast(`تحتاج ${cost} نقطة لبناء برج رشاش`);
      return false;
    }
    this.score -= cost;
    const idx = this.turrets.length;
    this.spawnTurretMesh(idx);
    audio.playBuild();
    const t = this.turrets[idx];
    this.spawnParticles(t.x, 2.5, t.z, 0xfbbf24, 18, 5.0);
    this.showToast(`تم نصب برج الرشاش الدفاعي (${this.turrets.length}/${DEFENSE_PRICES.maxTurrets})`);
    this.emitHud();
    return true;
  }

  // Shop: Build or Repair Destructible Defensive Wall (with POINTS)
  public buyOrRepairWall(): boolean {
    audio.unlock();
    const isRepair = this.wallBuilt && this.wallHp > 0;
    if (isRepair && this.wallHp >= this.wallMaxHp) {
      this.showToast('السور سليم بالكامل');
      return false;
    }
    const cost = isRepair ? DEFENSE_PRICES.wallRepairPoints : DEFENSE_PRICES.wallBuildPoints;
    if (this.score < cost) {
      this.showToast(`تحتاج ${cost} نقطة لبناء/إصلاح السور`);
      return false;
    }
    this.score -= cost;
    this.wallBuilt = true;
    this.wallHp = this.wallMaxHp;
    this.wallRig.root.visible = true;
    this.wallRig.applyHealthRatio(1);
    audio.playBuild();
    this.spawnParticles(HOME_PLOT.x, 1.8, HOME_PLOT.z + 7.2, 0xb47c4a, 18, 5.0);
    this.showToast(isRepair ? 'تم إصلاح السور الدفاعي بالكامل!' : 'تم بناء السور الدفاعي حول المأوى!');
    this.emitHud();
    return true;
  }

  private getMainlandCaptureCounts(): { captured: number; total: number } {
    const mainland = this.rivals.filter((r) => !r.isIsland);
    return {
      captured: mainland.filter((r) => r.captured).length,
      total: mainland.length,
    };
  }

  private getIslandCaptureCounts(): { captured: number; total: number } {
    const islands = this.rivals.filter((r) => r.isIsland);
    return {
      captured: islands.filter((r) => r.captured).length,
      total: islands.length,
    };
  }

  private isBoatUnlocked(): boolean {
    if (this.boatOwned) return true;
    const m = this.getMainlandCaptureCounts();
    return m.total > 0 && m.captured >= m.total;
  }

  private isNearDockOrWaterWalkway(x: number, z: number): boolean {
    // Allow walking smoothly along the mainland harbor wooden pier
    const dx = x - MAINLAND_DOCK.shoreX;
    const dz = z - MAINLAND_DOCK.shoreZ;
    const cos = Math.cos(-MAINLAND_DOCK.angle);
    const sin = Math.sin(-MAINLAND_DOCK.angle);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (lx >= -2.5 && lx <= 15.8 && Math.abs(lz) <= 2.4) return true;

    // Allow walking along every outer island pier
    for (const isl of OUTER_ISLANDS) {
      const dsx = isl.x + Math.cos(isl.dockAngle) * (isl.radius - 5);
      const dsz = isl.z + Math.sin(isl.dockAngle) * (isl.radius - 5);
      const idx = x - dsx;
      const idz = z - dsz;
      const ic = Math.cos(-isl.dockAngle);
      const is = Math.sin(-isl.dockAngle);
      const ilx = idx * ic - idz * is;
      const ilz = idx * is + idz * ic;
      if (ilx >= -2.5 && ilx <= 12.8 && Math.abs(ilz) <= 2.4) return true;
    }
    return false;
  }

  public buyBoat(): boolean {
    audio.unlock();
    if (this.boatOwned) {
      this.showToast('المركب القطبي متاح بالفعل عند المرسى الشرقي');
      return true;
    }
    if (!this.isBoatUnlocked()) {
      const m = this.getMainlandCaptureCounts();
      this.showToast(`سيطر على كل بيوت جزيرتك أولاً (${m.captured}/${m.total})`);
      return false;
    }
    const cost = DEFENSE_PRICES.boatPoints;
    if (this.score < cost) {
      this.showToast(`تحتاج ${cost} نقطة لشراء المركب القطبي`);
      return false;
    }
    this.score -= cost;
    this.boatOwned = true;
    this.boatX = MAINLAND_DOCK.boatSpawnX;
    this.boatZ = MAINLAND_DOCK.boatSpawnZ;
    this.boatRotY = MAINLAND_DOCK.angle + Math.PI / 2;
    this.ensureBoatSpawned();
    audio.playCaptureFanfare();
    this.spawnParticles(this.boatX, OCEAN_LEVEL + 1.2, this.boatZ, 0x38bdf8, 20, 5.5);
    this.showToast('تم شراء المركب القطبي! توجه نحو المرسى الشرقي للإبحار');
    this.cb.onBoatPurchased?.();
    this.persistState();
    this.emitHud();
    return true;
  }

  public toggleBoat(): void {
    if (this.phase !== 'playing' || !this.boatOwned) return;
    audio.unlock();
    if (this.inBoat) {
      const spot = findNearestLandSpot(this.boatX, this.boatZ);
      if (!spot) {
        this.showToast('اقترب من الشاطئ أو أحد المراسي للنزول');
        return;
      }
      this.inBoat = false;
      this.boatSpeed = 0;
      this.playerX = spot.x;
      this.playerZ = spot.z;
      this.playerRig.root.visible = true;
      audio.playFootstep();
      this.showToast('نزلت إلى الشاطئ — المركب ينتظرك هنا');
      this.emitHud();
      return;
    }

    const dist = Math.hypot(this.playerX - this.boatX, this.playerZ - this.boatZ);
    if (dist <= 8.2) {
      this.inBoat = true;
      this.boatSpeed = 0;
      this.playerX = this.boatX;
      this.playerZ = this.boatZ;
      this.playerRotY = this.boatRotY;
      audio.playCoin();
      this.showToast('أبحِر بالمركب نحو الجزر البعيدة المضيئة على الخريطة!');
      this.emitHud();
    } else {
      this.showToast('اقترب من المركب عند المرسى أولاً');
    }
  }

  public upgradeItem(kind: 'weapon' | 'coat' | 'tool' | 'ration'): boolean {
    audio.unlock();
    if (kind === 'weapon') {
      const cost = 45 + (this.upgrades.weaponLevel - 1) * 40;
      if (this.coins < cost) return false;
      this.coins -= cost;
      this.upgrades.weaponLevel += 1;
      audio.playCoin();
      this.showToast(`تم تطوير قوة الأسلحة إلى المستوى ${this.upgrades.weaponLevel}`);
      this.emitHud();
      return true;
    }
    if (kind === 'coat') {
      const cost = 50 + (this.upgrades.coatLevel - 1) * 45;
      if (this.coins < cost) return false;
      this.coins -= cost;
      this.upgrades.coatLevel += 1;
      this.maxHp += 15;
      this.playerHp = Math.min(this.maxHp, this.playerHp + 20);
      audio.playCoin();
      this.showToast(`تم تعزيز المعطف الحراري للمستوى ${this.upgrades.coatLevel}`);
      this.emitHud();
      return true;
    }
    if (kind === 'tool') {
      const cost = 40 + (this.upgrades.toolLevel - 1) * 35;
      if (this.coins < cost) return false;
      this.coins -= cost;
      this.upgrades.toolLevel += 1;
      audio.playCoin();
      this.showToast(`تم تطوير أدوات الجمع والبناء للمستوى ${this.upgrades.toolLevel}`);
      this.emitHud();
      return true;
    }
    if (kind === 'ration') {
      const cost = 25;
      if (this.coins < cost) return false;
      this.coins -= cost;
      this.resources.rations += 1;
      audio.playCoin();
      this.emitHud();
      return true;
    }
    return false;
  }

  public triggerPrimaryAction(): void {
    if (this.phase !== 'playing') return;
    audio.unlock();
    if (this.swingCooldown > 0) return;

    const tool = TOOL_SPECS[this.activeTool];
    this.swingCooldown = tool.cooldown;
    const damage = tool.damage + (this.upgrades.weaponLevel - 1) * 9;

    // Automatic Gun Firing!
    if (tool.isGun) {
      let dirX = Math.sin(this.playerRotY);
      let dirZ = Math.cos(this.playerRotY);

      // Gentle smart aim assist toward nearest visible enemy/rival guard within range
      let bestDist = tool.range;
      let aimX = dirX;
      let aimZ = dirZ;
      for (const es of this.enemySoldiers) {
        if (es.dead) continue;
        const d = Math.hypot(es.x - this.playerX, es.z - this.playerZ);
        if (d < bestDist) {
          bestDist = d;
          aimX = es.x - this.playerX;
          aimZ = es.z - this.playerZ;
        }
      }
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
        if (d < bestDist) {
          bestDist = d;
          aimX = e.x - this.playerX;
          aimZ = e.z - this.playerZ;
        }
      }
      for (const r of this.rivals) {
        if (r.captured) continue;
        if (r.guardAlive) {
          const d = Math.hypot(r.guardX - this.playerX, r.guardZ - this.playerZ);
          if (d < bestDist) {
            bestDist = d;
            aimX = r.guardX - this.playerX;
            aimZ = r.guardZ - this.playerZ;
          }
        }
      }
      if (this.cameraMode === 'first') {
        dirX = -Math.sin(this.cameraYawOffset);
        dirZ = -Math.cos(this.cameraYawOffset);
        this.playerRotY = Math.atan2(dirX, dirZ);
      } else if (bestDist < tool.range) {
        dirX = aimX;
        dirZ = aimZ;
        this.playerRotY = Math.atan2(dirX, dirZ);
      }

      const len = Math.max(0.01, Math.hypot(dirX, dirZ));
      const nx = dirX / len;
      const nz = dirZ / len;
      const mx = this.playerX + nx * 1.1;
      const mz = this.playerZ + nz * 1.1;
      const my = (this.inBoat ? OCEAN_LEVEL + 0.62 : groundHeightAt(this.playerX, this.playerZ)) + 1.3;

      this.spawnBullet(
        mx,
        my,
        mz,
        nx,
        nz,
        tool.bulletSpeed ?? 40,
        damage,
        tool.bulletColor ?? 0xfde047,
        true
      );
      audio.playGunshot(tool.id as 'smg' | 'rifle' | 'lmg');
      this.muzzleLight.position.set(mx, my, mz);
      this.muzzleLight.intensity = 6;
      this.muzzleTimer = 0.05;
      this.swingTimer = 0.1;
      this.shake(0.09, 0.08);
      this.spawnParticles(mx, my, mz, tool.bulletColor ?? 0xfde047, 3, 2.5, 2, 0.55);

      this.cb.onLocalShot?.({
        x: mx,
        y: my,
        z: mz,
        dirX: nx,
        dirZ: nz,
        colorHex: tool.bulletColor ?? 0xfde047,
      });
      return;
    }

    // Melee / Gather Swing
    this.swingTimer = 0.24;
    const fwdX = Math.sin(this.playerRotY);
    const fwdZ = Math.cos(this.playerRotY);
    const hitRange = tool.range;

    let didHit = false;
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const dx = enemy.x - this.playerX;
      const dz = enemy.z - this.playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist <= hitRange + enemy.radius) {
        const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.01, dist);
        if (dot > -0.25 || dist < 1.8) {
          this.damageEnemy(enemy, damage);
          didHit = true;
        }
      }
    }

    for (const es of this.enemySoldiers) {
      if (es.dead) continue;
      const dx = es.x - this.playerX;
      const dz = es.z - this.playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist <= hitRange + 0.95) {
        const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.01, dist);
        if (dot > -0.25 || dist < 1.8) {
          this.damageEnemySoldier(es, damage);
          didHit = true;
        }
      }
    }

    for (const rival of this.rivals) {
      if (rival.captured) continue;
      if (rival.guardAlive && rival.guardRig) {
        const dx = rival.guardX - this.playerX;
        const dz = rival.guardZ - this.playerZ;
        if (Math.hypot(dx, dz) <= hitRange + 0.9) {
          this.damageRivalGuard(rival, damage);
          didHit = true;
        }
      }
      const sDist = Math.hypot(rival.x - this.playerX, rival.z - this.playerZ);
      if (sDist <= hitRange + 3.4) {
        this.damageRivalBase(rival, Math.round(damage * (rival.guardAlive ? 0.65 : 1.35)));
        didHit = true;
      }
    }

    if (!didHit) {
      for (const node of this.nodes) {
        if (node.depleted) continue;
        if (Math.hypot(node.x - this.playerX, node.z - this.playerZ) <= hitRange + node.radius) {
          this.harvestNode(node);
          didHit = true;
          break;
        }
      }
    }

    if (!didHit) audio.playSwing();
    this.emitHud();
  }

  public triggerBuildOrInteract(): void {
    if (this.phase !== 'playing') return;
    audio.unlock();

    if (this.inBoat || (this.boatOwned && Math.hypot(this.playerX - this.boatX, this.playerZ - this.boatZ) <= 8.2)) {
      this.toggleBoat();
      return;
    }

    for (const rival of this.rivals) {
      if (!rival.captured && Math.hypot(rival.x - this.playerX, rival.z - this.playerZ) < 6.5) {
        this.triggerPrimaryAction();
        return;
      }
    }

    if (this.shelterStage >= SHELTER_STAGES.length - 1) {
      this.warmth = Math.min(this.maxWarmth, this.warmth + 10);
      this.showToast('مأواك محصن بالكامل — توجه للسيطرة على مآوي المنافسين');
      return;
    }

    const next = SHELTER_STAGES[this.shelterStage + 1];
    if (
      this.resources.wood < next.wood ||
      this.resources.stone < next.stone ||
      this.resources.fur < next.fur
    ) {
      const missing: string[] = [];
      if (this.resources.wood < next.wood) missing.push(`${next.wood - this.resources.wood} خشب`);
      if (this.resources.stone < next.stone) missing.push(`${next.stone - this.resources.stone} حجر`);
      if (this.resources.fur < next.fur) missing.push(`${next.fur - this.resources.fur} فرو`);
      this.showToast(`ينقصك: ${missing.join(' · ')}`);
      return;
    }

    this.resources.wood -= next.wood;
    this.resources.stone -= next.stone;
    this.resources.fur -= next.fur;
    this.shelterStage += 1;
    this.score += next.scoreBonus;
    this.coins += next.coinsBonus;
    this.warmth = Math.min(this.maxWarmth, this.warmth + 30);

    this.homeShelter.applyStage(this.shelterStage);
    audio.playBuild();
    this.shake(0.24, 0.28);
    this.hitstopTimer = 0.035;
    this.spawnParticles(HOME_PLOT.x, 1.5, HOME_PLOT.z, 0xfbbf24, 18, 5.2, 7.5, 1.1);
    this.addCallout(`✓ ${next.name}`, '#fbbf24', HOME_PLOT.x, 3.6, HOME_PLOT.z);
    this.addCallout(`+${next.scoreBonus} نقطة`, '#34d399', HOME_PLOT.x, 4.4, HOME_PLOT.z);
    this.showToast(`تم بناء ${next.name} (+${next.scoreBonus} نقطة)`);

    this.checkLevelCompletion();
    this.emitHud();
  }

  private damageEnemy(enemy: EnemyAnimal, amount: number): void {
    enemy.hp -= amount;
    enemy.hitFlash = 0.16;
    enemy.state = 'chase';
    const dx = enemy.x - this.playerX;
    const dz = enemy.z - this.playerZ;
    const len = Math.max(0.1, Math.hypot(dx, dz));
    enemy.x += (dx / len) * 0.45;
    enemy.z += (dz / len) * 0.45;

    audio.playHit(enemy.hp <= 0);
    this.shake(enemy.hp <= 0 ? 0.24 : 0.08, enemy.hp <= 0 ? 0.22 : 0.08);
    if (enemy.hp <= 0) this.hitstopTimer = 0.04;
    this.spawnParticles(enemy.x, 1.0, enemy.z, 0xef4444, enemy.hp <= 0 ? 16 : 6, 4.5);
    this.addCallout(`-${amount}`, '#fca5a5', enemy.x, 2.0, enemy.z);

    if (enemy.hp <= 0) {
      enemy.dead = true;
      enemy.respawnTimer = 22;
      enemy.rig.root.visible = false;
      this.kills += 1;
      const furDrop = enemy.kind === 'bear' ? 3 : 1;
      const coinDrop = enemy.kind === 'bear' ? 55 : 22;
      const pts = enemy.kind === 'bear' ? 220 : 100;
      this.resources.fur += furDrop;
      this.coins += coinDrop;
      this.score += pts;
      if (enemy.kind === 'bear') {
        this.resources.rations += 1;
        this.addCallout('+1 مؤونة · +220 نقطة', '#fcd34d', enemy.x, 2.6, enemy.z);
      } else {
        this.addCallout(`+${pts} نقطة · +${coinDrop} عملة`, '#fcd34d', enemy.x, 2.4, enemy.z);
      }
      audio.playCoin();
      this.checkLevelCompletion();
    }
  }

  private damageRivalGuard(rival: RivalBase, amount: number): void {
    if (!rival.guardRig) return;
    rival.guardHp -= amount;
    rival.guardHitFlash = 0.16;
    rival.guardState = 'chase';
    audio.playHit(rival.guardHp <= 0);
    this.spawnParticles(rival.guardX, 1.4, rival.guardZ, 0xf87171, 8, 4.2);
    this.addCallout(`-${amount}`, '#fda4af', rival.guardX, 2.4, rival.guardZ);

    if (rival.guardHp <= 0) {
      rival.guardAlive = false;
      rival.guardRig.root.visible = false;
      this.kills += 1;
      this.coins += 45;
      this.score += 190;
      this.addCallout(`هزمت ${rival.name}!`, '#fbbf24', rival.guardX, 2.7, rival.guardZ);
      this.showToast(`سقط حارس مأوى ${rival.name} — حطّم المأوى للسيطرة عليه!`);
      this.checkLevelCompletion();
    }
  }

  private damageRivalBase(rival: RivalBase, siegeDmg: number): void {
    rival.hp = Math.max(0, rival.hp - siegeDmg);
    audio.playHit(true);
    this.spawnParticles(rival.x, 1.8, rival.z, 0xb47c4a, 7, 3.8);
    this.addCallout(`-${siegeDmg}`, '#fb923c', rival.x, 3.8, rival.z);
    if (rival.hp <= 0) {
      this.captureRivalBase(rival);
    }
  }

  private captureRivalBase(rival: RivalBase): void {
    rival.captured = true;
    rival.hp = rival.maxHp;
    rival.guardAlive = false;
    if (rival.guardRig) rival.guardRig.root.visible = false;
    for (const es of this.enemySoldiers) {
      if (es.rivalId === rival.id && !es.dead) {
        es.dead = true;
        es.raiding = false;
        es.rig.root.visible = false;
      }
    }
    rival.shelterRig.bannerMat.color.setHex(0x10b981);
    rival.shelterRig.applyStage(Math.max(4, rival.stage));

    this.capturedThisLevel += 1;
    this.totalCapturedAllTime += 1;
    const islandBonus = rival.isIsland ? 380 : 0;
    const islandCoinBonus = rival.isIsland ? 140 : 0;
    const coinReward = 130 + rival.stage * 45 + this.level * 25 + islandCoinBonus;
    const scoreReward = 440 + rival.stage * 110 + islandBonus;
    this.coins += coinReward;
    this.score += scoreReward;
    this.resources.wood += rival.isIsland ? 6 : 4;
    this.resources.stone += rival.isIsland ? 5 : 3;
    this.resources.fur += 2;
    this.resources.rations += 1;

    audio.playCaptureFanfare();
    this.hitstopTimer = 0.06;
    this.shake(0.38, 0.35);
    this.spawnParticles(rival.x, 3.2, rival.z, 0xfbbf24, 28, 7.2, 6.2, 1.25);
    this.spawnParticles(rival.x, 2.5, rival.z, 0x34d399, 18, 5.8, 5.0, 1.0);
    this.addCallout(`سيطرت على مأوى ${rival.name}!`, '#34d399', rival.x, 4.2, rival.z);
    this.addCallout(`+${scoreReward} نقطة · +${coinReward} عملة`, '#fde047', rival.x, 5.1, rival.z);

    const mCounts = this.getMainlandCaptureCounts();
    if (!rival.isIsland && mCounts.total > 0 && mCounts.captured >= mCounts.total && !this.boatOwned) {
      this.showToast('أحسنت! سيطرت على كامل جزيرتك — فُتح المركب القطبي في المتجر!');
    } else {
      this.showToast(`تمت السيطرة على مأوى ${rival.name} (+${scoreReward} نقطة)`);
    }

    this.persistState();
    this.checkLevelCompletion();
  }

  private harvestNode(node: ResourceNode): void {
    const toolBonus =
      node.kind === 'tree'
        ? TOOL_SPECS[this.activeTool].woodBonus
        : node.kind === 'rock'
        ? TOOL_SPECS[this.activeTool].stoneBonus
        : 2;
    const dmg = 14 + toolBonus * 6 + (this.upgrades.toolLevel - 1) * 5;
    node.hp -= dmg;
    node.shakeTimer = 0.22;

    if (node.kind === 'tree') {
      audio.playChopWood();
      this.spawnParticles(node.x, 1.8, node.z, 0x8b5a2b, 8, 3.6);
      this.spawnParticles(node.x, 2.4, node.z, 0xffffff, 5, 2.8);
      const gained = 1 + (this.activeTool === 'axe' ? 1 : 0);
      this.resources.wood += gained;
      this.score += 15;
      this.addCallout(`+${gained} خشب`, '#d6a46d', node.x, 2.8, node.z);
    } else if (node.kind === 'rock') {
      audio.playMineStone();
      this.spawnParticles(node.x, 1.2, node.z, 0x94a3b8, 9, 4.2);
      const gained = 1 + (this.activeTool === 'pickaxe' ? 1 : 0);
      this.resources.stone += gained;
      this.score += 18;
      if (Math.random() < 0.38) {
        this.coins += 8;
        this.addCallout(`+${gained} حجر · +8 عملة`, '#7dd3fc', node.x, 2.2, node.z);
      } else {
        this.addCallout(`+${gained} حجر`, '#cbd5e1', node.x, 2.2, node.z);
      }
    } else {
      audio.playBuild();
      this.spawnParticles(node.x, 0.9, node.z, 0xf59e0b, 12, 4.6);
    }

    this.shake(0.08, 0.1);

    if (node.hp <= 0) {
      node.depleted = true;
      node.respawnTimer = node.kind === 'crate' ? 40 : 28;
      node.mesh.visible = false;
      if (node.kind === 'tree') {
        this.resources.wood += 2;
        this.addCallout('+2 خشب إضافي', '#fbbf24', node.x, 3.1, node.z);
      } else if (node.kind === 'rock') {
        this.resources.stone += 2;
        this.coins += 14;
        this.addCallout('+2 حجر · +14 عملة', '#fde047', node.x, 2.4, node.z);
      } else {
        this.resources.wood += 3;
        this.resources.stone += 2;
        this.resources.fur += 1;
        this.resources.rations += 1;
        this.coins += 38;
        this.score += 95;
        audio.playCoin();
        this.addCallout('غنائم الصندوق! +95 نقطة', '#fbbf24', node.x, 2.4, node.z);
      }
    }
  }

  private persistState(): void {
    this.cb.onPersist(
      this.score,
      this.coins,
      this.level,
      this.totalCapturedAllTime,
      this.ownedTools,
      this.ownedOutfits,
      this.activeOutfit
    );
  }

  private checkLevelCompletion(): void {
    if (this.phase !== 'playing') return;
    const goal = getLevelGoal(this.level);
    const mCounts = this.getMainlandCaptureCounts();
    if (
      this.shelterStage >= goal.targetShelterStage &&
      this.kills >= goal.targetKills &&
      mCounts.captured >= Math.min(goal.targetCaptures, mCounts.total)
    ) {
      this.levelRewardCoins = 120 + this.level * 55;
      this.levelRewardScore = 400 + this.level * 180;
      this.coins += this.levelRewardCoins;
      this.score += this.levelRewardScore;
      this.phase = 'levelComplete';
      audio.playLevelUp();
      this.persistState();
      this.emitHud();
    }
  }

  private shake(intensity: number, duration: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private showToast(text: string): void {
    this.toastText = text;
    this.toastTimer = 3.2;
  }

  private addCallout(text: string, color: string, wx: number, wy: number, wz: number): void {
    this.callouts.push({
      id: this.calloutSeq++,
      text,
      color,
      wx,
      wy,
      wz,
      x: 50,
      y: 45,
      life: 1.25,
    });
    if (this.callouts.length > 8) this.callouts.shift();
  }

  private orientationTimer: number | null = null;

  private attachListeners(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleOrientationChange);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointermove', this.handlePointerMove);
    canvas.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('pointercancel', this.handlePointerUp);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleOrientationChange = (): void => {
    this.handleResize();
    if (this.orientationTimer !== null) window.clearTimeout(this.orientationTimer);
    this.orientationTimer = window.setTimeout(() => {
      this.orientationTimer = null;
      this.handleResize();
    }, 180);
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const vv = window.visualViewport;
    const w = Math.max(1, this.container.clientWidth || vv?.width || window.innerWidth || 1280);
    const h = Math.max(1, this.container.clientHeight || vv?.height || window.innerHeight || 720);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const k = e.key.toLowerCase();
    this.keys.add(k);

    if (k === 'escape' && (this.phase === 'playing' || this.phase === 'paused')) {
      this.togglePause();
    } else if (this.phase === 'playing') {
      if (k === ' ' || k === 'j') {
        e.preventDefault();
        this.actionHeld = true;
        this.triggerPrimaryAction();
      } else if (k === 'e' || k === 'b') {
        this.triggerBuildOrInteract();
      } else if (k === 'r') {
        this.eatRation();
      } else if (k === 'v') {
        this.toggleCameraMode();
      } else if (k === '1') this.setTool('axe');
      else if (k === '2') this.setTool('pickaxe');
      else if (k === '3') this.setTool('spear');
      else if (k === '4') this.setTool('hammer');
      else if (k === '5') this.setTool('smg');
      else if (k === '6') this.setTool('rifle');
      else if (k === '7') this.setTool('lmg');
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const k = e.key.toLowerCase();
    this.keys.delete(k);
    if (k === ' ' || k === 'j') this.actionHeld = false;
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.joyX = 0;
    this.joyY = 0;
    this.actionHeld = false;
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    if (this.dragPointerId !== null) return;
    this.dragPointerId = e.pointerId;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (e.pointerId !== this.dragPointerId || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastDragX;
    const dy = e.clientY - this.lastDragY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    this.cameraYawOffset -= dx * (this.cameraMode === 'first' ? 0.0046 : 0.005);
    if (this.cameraMode === 'first') {
      this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch - dy * 0.0042, -0.5, 0.56);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.dragPointerId) this.dragPointerId = null;
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 6);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedTime += dt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
    } else {
      this.updateSimulation(dt);
    }

    this.updateBullets(dt);
    this.updateSnow(dt);
    this.updateParticles(dt);
    this.updateRemotePeersVisuals(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.085) {
      this.hudTimer = 0;
      this.emitHud();
    }

    this.syncTimer += dt;
    if (this.phase === 'playing' && this.syncTimer >= 0.14) {
      this.syncTimer = 0;
      this.cb.onLocalSync?.({
        x: this.playerX,
        z: this.playerZ,
        rotY: this.playerRotY,
        tool: this.activeTool,
        outfitId: this.activeOutfit,
        gender: this.gender,
        hp: Math.round(this.playerHp),
        shelterStage: this.shelterStage,
      });
    }

    this.scheduleNextFrame();
  };

  private updateSimulation(dt: number): void {
    const flick = 0.88 + Math.sin(this.elapsedTime * 13) * 0.14 + Math.cos(this.elapsedTime * 21) * 0.08;
    if (this.homeShelter) {
      this.homeShelter.flameGroup.scale.set(1, flick, 1);
      if (this.homeShelter.fireLight) this.homeShelter.fireLight.intensity = 6.2 * flick;
      this.homeShelter.bannerCloth.rotation.y =
        Math.sin(this.elapsedTime * 3.5 + this.blizzardIntensity * 5) *
        (0.18 + this.blizzardIntensity * 0.25);
    }

    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) this.muzzleLight.intensity = 0;
    }

    if (this.skyUniforms) this.skyUniforms.uTime.value = this.elapsedTime;

    // Gentle rising campfire embers & chimney smoke puffs for realistic life
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 0.28;
      if (this.homeShelter && this.shelterStage >= 4) {
        this.spawnParticles(HOME_PLOT.x, 1.1, HOME_PLOT.z + 3.95, 0xfb923c, 1, 0.7, -1.6, 0.45);
        this.spawnParticles(HOME_PLOT.x + 1.35, 5.05, HOME_PLOT.z - 1.05, 0xe2e8f0, 1, 0.65, -0.75, 1.15);
      }
      for (const r of this.rivals) {
        if (r.stage >= 3 && Math.hypot(r.x - this.playerX, r.z - this.playerZ) < 38) {
          this.spawnParticles(r.x, 4.9, r.z, 0xcbd5e1, 1, 0.55, -0.7, 1.05);
        }
      }
    }

    if (this.phase === 'title') {
      this.playerRig.bodyPivot.position.y = Math.sin(this.elapsedTime * 2.1) * 0.02;
      this.playerRig.rightArm.rotation.x = -0.35 + Math.sin(this.elapsedTime * 1.4) * 0.05;
      audio.updateWind(0.15, true);
      audio.setMusicIntensity(0.32);
      audio.setAutoTrack('explore');
      return;
    }

    if (this.phase !== 'playing') return;

    if (this.actionHeld && TOOL_SPECS[this.activeTool].isGun && this.swingCooldown <= 0) {
      this.triggerPrimaryAction();
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastText = null;
    }

    // Periodic Rival Soldier Raid Wave toward player's shelter/wall (mainland only)!
    const goal = getLevelGoal(this.level);
    this.raidTimer -= dt;
    if (this.raidTimer <= 0) {
      this.raidTimer = goal.raidIntervalSec;
      const liveRivalSoldiers = this.enemySoldiers.filter(
        (es) => !es.dead && !es.raiding && !es.rivalId.startsWith('island_')
      );
      if (liveRivalSoldiers.length > 0) {
        const raiders = liveRivalSoldiers.slice(0, Math.min(2 + Math.floor(this.level / 2), liveRivalSoldiers.length));
        raiders.forEach((es) => {
          es.raiding = true;
        });
        audio.playWarHorn();
        this.showToast(`تنبيه! ${raiders.length} من جنود العدو يشنون هجوماً على مأواك!`);
      }
    }

    // Dynamic music theme switching based on live battle/storm/raid state
    const anyCloseEnemy =
      this.enemies.some((e) => !e.dead && Math.hypot(e.x - this.playerX, e.z - this.playerZ) < 18) ||
      this.enemySoldiers.some((es) => !es.dead && (es.raiding || Math.hypot(es.x - this.playerX, es.z - this.playerZ) < 22));
    if (this.isBlizzard) {
      audio.setAutoTrack('storm');
      audio.setMusicIntensity(0.92);
    } else if (this.soldierOrder === 'assault' && this.enemySoldiers.some((es) => !es.dead)) {
      audio.setAutoTrack('assault');
      audio.setMusicIntensity(0.9);
    } else if (anyCloseEnemy) {
      audio.setAutoTrack('combat');
      audio.setMusicIntensity(0.82);
    } else {
      audio.setAutoTrack('explore');
      audio.setMusicIntensity(0.42);
    }

    this.stormCycleTimer -= dt * goal.blizzardFrequency;
    if (this.stormCycleTimer <= 0) {
      this.isBlizzard = !this.isBlizzard;
      this.stormCycleTimer = this.isBlizzard ? 14 + Math.random() * 6 : 20 + Math.random() * 8;
      this.showToast(
        this.isBlizzard
          ? 'عاصفة جليدية تقترب! احتمِ بمأواك أو موقد التدفئة'
          : 'هدأت العاصفة الجليدية — وقت ممتاز للاستكشاف والهجوم'
      );
    }
    const targetIntensity = this.isBlizzard ? 1 : 0;
    this.blizzardIntensity = THREE.MathUtils.damp(this.blizzardIntensity, targetIntensity, 1.4, dt);
    this.currentSky.copy(this.clearSky).lerp(this.stormSky, this.blizzardIntensity);
    (this.scene.background as THREE.Color).copy(this.currentSky);
    this.fog.color.copy(this.currentSky);
    this.fog.density = THREE.MathUtils.lerp(0.0038, 0.018, this.blizzardIntensity);
    this.sunLight.intensity = THREE.MathUtils.lerp(2.35, 0.72, this.blizzardIntensity);
    if (this.skyUniforms) this.skyUniforms.uStorm.value = this.blizzardIntensity;

    // Gentle ocean surface shimmer & boat bobbing
    if (this.oceanMesh) {
      this.oceanMesh.position.y = OCEAN_LEVEL + Math.sin(this.elapsedTime * 1.15) * 0.08;
    }
    if (this.boatRig && this.boatOwned) {
      const bob = Math.sin(this.elapsedTime * 2.1) * 0.09;
      this.boatRig.hull.position.y = bob;
      this.boatRig.hull.rotation.z = Math.sin(this.elapsedTime * 1.7) * 0.045;
      this.boatRig.hull.rotation.x = Math.cos(this.elapsedTime * 1.5) * 0.03 - Math.min(0.08, Math.abs(this.boatSpeed) * 0.004);
      this.boatRig.flag.rotation.y = Math.sin(this.elapsedTime * 4.5 + this.blizzardIntensity * 5) * 0.35;
    }

    const inHomeWarm = this.isPlayerInWarmShelter();
    audio.updateWind(this.blizzardIntensity, inHomeWarm);

    const outfitSpec = OUTFIT_CATALOG.find((o) => o.id === this.activeOutfit);
    const outfitBonus = outfitSpec ? outfitSpec.coatArmorBonus : 0;

    if (inHomeWarm) {
      const rate = 14 + this.shelterStage * 4.5;
      this.warmth = Math.min(this.maxWarmth, this.warmth + rate * dt);
      if (this.shelterStage >= 4) {
        this.playerHp = Math.min(this.maxHp, this.playerHp + 2.8 * dt);
      }
    } else {
      const coatResist = Math.max(0.22, 1 - (this.upgrades.coatLevel - 1) * 0.14 - outfitBonus);
      const boatFactor = this.inBoat ? 0.62 : 1;
      const drain = (1.15 + this.blizzardIntensity * 4.4) * coatResist * boatFactor;
      this.warmth = Math.max(0, this.warmth - drain * dt);
      if (this.warmth <= 0) {
        this.playerHp -= (3.8 + this.blizzardIntensity * 2.5) * dt;
        if (this.playerHp <= 0) {
          this.triggerGameOver('cold');
          return;
        }
      }
    }

    let ix = this.joyX;
    let iz = this.joyY;
    if (this.keys.has('w') || this.keys.has('arrowup')) iz -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) iz += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) ix -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) ix += 1;

    const mag = Math.hypot(ix, iz);
    if (this.inBoat && this.boatRig) {
      if (mag > 0.08) {
        const clamped = Math.min(1, mag);
        ix = (ix / mag) * clamped;
        iz = (iz / mag) * clamped;
        const sinY = Math.sin(this.cameraYawOffset);
        const cosY = Math.cos(this.cameraYawOffset);
        const wx = ix * cosY + iz * sinY;
        const wz = -ix * sinY + iz * cosY;

        const targetSpeed = (14.5 - this.blizzardIntensity * 2.0) * clamped;
        this.boatSpeed = THREE.MathUtils.damp(this.boatSpeed, targetSpeed, 5.5, dt);

        const nx = this.boatX + wx * this.boatSpeed * dt;
        const nz = this.boatZ + wz * this.boatSpeed * dt;
        if (Math.hypot(nx, nz) < WORLD_MAP_LIMIT && isSailableWater(nx, nz)) {
          this.boatX = nx;
          this.boatZ = nz;
        } else if (Math.hypot(nx, this.boatZ) < WORLD_MAP_LIMIT && isSailableWater(nx, this.boatZ)) {
          this.boatX = nx;
        } else if (Math.hypot(this.boatX, nz) < WORLD_MAP_LIMIT && isSailableWater(this.boatX, nz)) {
          this.boatZ = nz;
        }

        const targetYaw = Math.atan2(wx, wz);
        let diff = targetYaw - this.boatRotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.boatRotY += diff * Math.min(1, dt * 8.5);

        this.wakeTimer -= dt;
        if (this.wakeTimer <= 0) {
          this.wakeTimer = 0.08;
          this.spawnParticles(
            this.boatX - Math.sin(this.boatRotY) * 2.8,
            OCEAN_LEVEL + 0.16,
            this.boatZ - Math.cos(this.boatRotY) * 2.8,
            0xe0f2fe,
            2,
            1.6,
            -0.6,
            0.55
          );
        }
      } else {
        this.boatSpeed = THREE.MathUtils.damp(this.boatSpeed, 0, 4.5, dt);
      }

      this.boatRig.root.position.set(this.boatX, OCEAN_LEVEL + 0.08, this.boatZ);
      this.boatRig.root.rotation.y = this.boatRotY;
      this.playerX = this.boatX;
      this.playerZ = this.boatZ;
      this.playerRotY = this.boatRotY;
      this.playerRig.root.position.set(this.boatX, OCEAN_LEVEL + 0.62, this.boatZ);
      this.playerRig.root.rotation.y = this.boatRotY;
      this.playerRig.leftLeg.rotation.x = 0;
      this.playerRig.rightLeg.rotation.x = 0;
      this.playerRig.leftArm.rotation.x = -0.5;
      this.playerRig.rightArm.rotation.x = -0.5;
    } else {
      if (mag > 0.08) {
        const clamped = Math.min(1, mag);
        ix = (ix / mag) * clamped;
        iz = (iz / mag) * clamped;
        const sinY = Math.sin(this.cameraYawOffset);
        const cosY = Math.cos(this.cameraYawOffset);
        const wx = ix * cosY + iz * sinY;
        const wz = -ix * sinY + iz * cosY;

        const moveSpeed = (7.2 - this.blizzardIntensity * 0.9) * (this.warmth < 15 ? 0.85 : 1);
        const nx = this.playerX + wx * moveSpeed * dt;
        const nz = this.playerZ + wz * moveSpeed * dt;
        const canStep = (x: number, z: number) =>
          Math.hypot(x, z) < WORLD_MAP_LIMIT &&
          (isOnWalkableLand(x, z) || this.isNearDockOrWaterWalkway(x, z));

        if (canStep(nx, nz)) {
          this.playerX = nx;
          this.playerZ = nz;
        } else if (canStep(nx, this.playerZ)) {
          this.playerX = nx;
        } else if (canStep(this.playerX, nz)) {
          this.playerZ = nz;
        }

        if (this.cameraMode === 'first') {
          this.playerRotY = Math.atan2(-sinY, -cosY);
        } else {
          const targetYaw = Math.atan2(wx, wz);
          let diff = targetYaw - this.playerRotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.playerRotY += diff * Math.min(1, dt * 13);
        }

        this.playerAnimPhase += dt * 11 * clamped;
        audio.playFootstep();
      } else {
        if (this.cameraMode === 'first') {
          this.playerRotY = Math.atan2(-Math.sin(this.cameraYawOffset), -Math.cos(this.cameraYawOffset));
        }
        this.playerAnimPhase += dt * 2.0;
      }

      const moving = mag > 0.1;
      const legSwing = moving ? Math.sin(this.playerAnimPhase) * 0.58 : 0;
      this.playerRig.leftLeg.rotation.x = legSwing;
      this.playerRig.rightLeg.rotation.x = -legSwing;
      this.playerRig.leftArm.rotation.x = -legSwing * 0.65;
      this.playerRig.bodyPivot.position.y = moving
        ? Math.abs(Math.cos(this.playerAnimPhase)) * 0.08
        : Math.sin(this.playerAnimPhase) * 0.02;

      if (this.swingCooldown > 0) this.swingCooldown -= dt;
      if (this.swingTimer > 0) {
        this.swingTimer -= dt;
        if (TOOL_SPECS[this.activeTool].isGun) {
          this.playerRig.rightArm.rotation.x = -1.38 + this.swingTimer * 2.0;
        } else {
          const s = Math.sin((1 - this.swingTimer / 0.24) * Math.PI);
          this.playerRig.rightArm.rotation.x = -0.9 - s * 1.15;
          this.playerRig.rightArm.rotation.z = -0.25 + s * 0.35;
        }
      } else {
        this.playerRig.rightArm.rotation.x = TOOL_SPECS[this.activeTool].isGun
          ? -1.25
          : -0.3 + legSwing * 0.4;
        this.playerRig.rightArm.rotation.z = 0;
      }

      const py = this.isNearDockOrWaterWalkway(this.playerX, this.playerZ)
        ? Math.max(groundHeightAt(this.playerX, this.playerZ), OCEAN_LEVEL + 0.45)
        : groundHeightAt(this.playerX, this.playerZ);
      this.playerRig.root.position.set(this.playerX, py, this.playerZ);
      this.playerRig.root.rotation.y = this.playerRotY;
    }

    if (this.playerHitFlash > 0) {
      this.playerHitFlash -= dt;
      const em = this.playerHitFlash > 0 ? 0xff4444 : 0x000000;
      this.playerRig.flashMaterials.forEach((m) => m.emissive.setHex(em));
    }
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    if (this.swingCooldown > 0 && this.inBoat) this.swingCooldown -= dt;

    for (const node of this.nodes) {
      if (node.depleted) {
        node.respawnTimer -= dt;
        if (node.respawnTimer <= 0) {
          node.depleted = false;
          node.hp = node.maxHp;
          node.mesh.visible = true;
        }
      } else if (node.shakeTimer > 0) {
        node.shakeTimer -= dt;
        node.mesh.rotation.z = Math.sin(this.elapsedTime * 55) * 0.08 * (node.shakeTimer / 0.22);
        if (node.shakeTimer <= 0) node.mesh.rotation.z = 0;
      }
    }

    this.updateEnemies(dt);
    this.updateRivals(dt);
    this.updateSoldiers(dt);
    this.updateEnemySoldiers(dt);
    this.updateTurrets(dt);

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.wy += dt * 1.15;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }

    if (this.shakeTimer > 0) this.shakeTimer -= dt;
  }

  private damageEnemySoldier(es: EnemySoldier, amount: number): void {
    es.hp -= amount;
    es.hitFlash = 0.14;
    this.spawnParticles(es.x, 1.35, es.z, 0xef4444, es.hp <= 0 ? 14 : 4, 3.8);
    if (es.hp <= 0 && !es.dead) {
      es.dead = true;
      es.rig.root.visible = false;
      this.kills += 1;
      this.coins += 30;
      this.score += 120;
      audio.playHit(true);
      audio.playCoin();
      this.addCallout('+120 · جندي', '#fde047', es.x, 2.3, es.z);
      this.checkLevelCompletion();
    }
  }

  private damageDefenderSoldier(s: DefenderSoldier, amount: number): void {
    if (s.dead) return;
    s.hp -= amount;
    s.hitFlash = 0.14;
    this.spawnParticles(s.x, 1.3, s.z, 0xf87171, 4, 3.2);
    if (s.hp <= 0) {
      s.dead = true;
      s.respawnTimer = 14;
      s.rig.root.visible = false;
      this.showToast('سقط أحد جنودك — سيعود للتمركز بعد قليل');
    }
  }

  private updateSoldiers(dt: number): void {
    const assault = this.soldierOrder === 'assault';

    for (const s of this.soldiers) {
      if (s.dead) {
        s.respawnTimer -= dt;
        if (s.respawnTimer <= 0) {
          s.dead = false;
          s.hp = s.maxHp;
          s.x = HOME_PLOT.x + Math.cos(s.patrolAngle) * 5.8;
          s.z = HOME_PLOT.z + Math.sin(s.patrolAngle) * 5.8;
          s.rig.root.visible = true;
        }
        continue;
      }
      if (s.hitFlash > 0) {
        s.hitFlash -= dt;
        const em = s.hitFlash > 0 ? 0xff4444 : 0x000000;
        s.rig.flashMaterials.forEach((m) => m.emissive.setHex(em));
      }
      if (s.fireCooldown > 0) s.fireCooldown -= dt;

      // Pick nearest combat target: enemy soldiers first in war, then rival guards, then animals
      let targetX = 0;
      let targetZ = 0;
      let bestDist = assault ? 60 : 25;
      let hasTarget = false;
      let moveTarget = false;

      for (const es of this.enemySoldiers) {
        if (es.dead) continue;
        const d = Math.hypot(es.x - s.x, es.z - s.z);
        if (d < bestDist) {
          bestDist = d;
          targetX = es.x;
          targetZ = es.z;
          hasTarget = true;
          moveTarget = true;
        }
      }
      for (const r of this.rivals) {
        if (r.captured) continue;
        if (r.guardAlive) {
          const d = Math.hypot(r.guardX - s.x, r.guardZ - s.z);
          if (d < bestDist) {
            bestDist = d;
            targetX = r.guardX;
            targetZ = r.guardZ;
            hasTarget = true;
            moveTarget = true;
          }
        } else if (assault) {
          const d = Math.hypot(r.x - s.x, r.z - s.z);
          if (d < bestDist) {
            bestDist = d;
            targetX = r.x;
            targetZ = r.z;
            hasTarget = true;
            moveTarget = true;
          }
        }
      }
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - s.x, e.z - s.z);
        if (d < (assault ? 22 : bestDist)) {
          if (d < bestDist) {
            bestDist = d;
            targetX = e.x;
            targetZ = e.z;
            hasTarget = true;
            moveTarget = true;
          }
        }
      }

      if (hasTarget) {
        const dx = targetX - s.x;
        const dz = targetZ - s.z;
        const dist = Math.hypot(dx, dz);
        s.rotY = Math.atan2(dx, dz);
        s.rig.rightArm.rotation.x = -1.28;

        // In Assault mode, advance across the battlefield into firing range
        if (assault && moveTarget && dist > 11.5) {
          const spd = 4.6;
          s.x += (dx / dist) * spd * dt;
          s.z += (dz / dist) * spd * dt;
          s.animPhase += dt * 9;
          const sw = Math.sin(s.animPhase) * 0.48;
          s.rig.leftLeg.rotation.x = sw;
          s.rig.rightLeg.rotation.x = -sw;
        }

        if (dist <= 22 && s.fireCooldown <= 0) {
          s.fireCooldown = 0.58;
          this.spawnBullet(
            s.x + Math.sin(s.rotY) * 0.9,
            groundHeightAt(s.x, s.z) + 1.35,
            s.z + Math.cos(s.rotY) * 0.9,
            dx,
            dz,
            40,
            20,
            0x4ade80,
            true,
            false
          );
          audio.playGunshot('soldier');
        }
      } else {
        s.patrolAngle += dt * 0.35;
        const px = Math.cos(s.patrolAngle) * 5.8;
        const pz = Math.sin(s.patrolAngle) * 5.8;
        const dx = px - s.x;
        const dz = pz - s.z;
        s.x += dx * dt * 1.4;
        s.z += dz * dt * 1.4;
        if (Math.hypot(dx, dz) > 0.05) s.rotY = Math.atan2(dx, dz);
        s.animPhase += dt * 5;
        const sw = Math.sin(s.animPhase) * 0.35;
        s.rig.leftLeg.rotation.x = sw;
        s.rig.rightLeg.rotation.x = -sw;
        s.rig.rightArm.rotation.x = -0.6;
      }

      s.rig.root.position.set(s.x, groundHeightAt(s.x, s.z), s.z);
      s.rig.root.rotation.y = s.rotY;
    }
  }

  private updateEnemySoldiers(dt: number): void {
    const wallActive = this.wallBuilt && this.wallHp > 0;
    const wallRadius = 7.4;

    for (const es of this.enemySoldiers) {
      if (es.dead) continue;
      if (es.hitFlash > 0) {
        es.hitFlash -= dt;
        const em = es.hitFlash > 0 ? 0xffaa00 : 0x000000;
        es.rig.flashMaterials.forEach((m) => m.emissive.setHex(em));
      }
      if (es.fireCooldown > 0) es.fireCooldown -= dt;

      // Pick nearest opposing human target: friendly soldiers or player
      let tx = this.playerX;
      let tz = this.playerZ;
      let bestDist = Math.hypot(this.playerX - es.x, this.playerZ - es.z);
      let hasAggro = es.raiding || bestDist < 24;

      for (const s of this.soldiers) {
        if (s.dead) continue;
        const d = Math.hypot(s.x - es.x, s.z - es.z);
        if (d < bestDist || (!hasAggro && d < 24)) {
          bestDist = d;
          tx = s.x;
          tz = s.z;
          hasAggro = true;
        }
      }

      if (hasAggro) {
        const dx = tx - es.x;
        const dz = tz - es.z;
        const dist = Math.hypot(dx, dz);
        es.rotY = Math.atan2(dx, dz);
        es.rig.rightArm.rotation.x = -1.26;

        // Raiders march toward player's home base/wall; defenders advance within base zone
        const distFromHome = Math.hypot(es.x - HOME_PLOT.x, es.z - HOME_PLOT.z);
        const stopAtWall = wallActive && distFromHome > wallRadius && distFromHome < wallRadius + 3.2;

        if (!stopAtWall && dist > 10.5 && (es.raiding || Math.hypot(es.x - es.homeX, es.z - es.homeZ) < 16)) {
          const spd = es.raiding ? 3.8 : 3.2;
          const enx = es.x + (dx / dist) * spd * dt;
          const enz = es.z + (dz / dist) * spd * dt;
          if (isOnWalkableLand(enx, enz)) {
            es.x = enx;
            es.z = enz;
          }
          es.animPhase += dt * 7.5;
          const sw = Math.sin(es.animPhase) * 0.44;
          es.rig.leftLeg.rotation.x = sw;
          es.rig.rightLeg.rotation.x = -sw;
        }

        if (dist <= 20 && es.fireCooldown <= 0) {
          es.fireCooldown = Math.max(0.75, 1.35 - this.level * 0.08) + Math.random() * 0.35;
          this.spawnBullet(
            es.x + Math.sin(es.rotY) * 0.9,
            groundHeightAt(es.x, es.z) + 1.35,
            es.z + Math.cos(es.rotY) * 0.9,
            dx,
            dz,
            34,
            es.damage,
            0xf43f5e,
            false,
            true
          );
          audio.playGunshot('enemy');
        }
      } else {
        // Patrol smoothly around their rival shelter
        const ang = this.elapsedTime * 0.55 + es.id;
        const px = es.homeX + Math.cos(ang) * 6.4;
        const pz = es.homeZ + Math.sin(ang) * 6.4;
        const dx = px - es.x;
        const dz = pz - es.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.2) {
          es.x += (dx / d) * 2.2 * dt;
          es.z += (dz / d) * 2.2 * dt;
          es.rotY = Math.atan2(dx, dz);
          es.animPhase += dt * 5;
          const sw = Math.sin(es.animPhase) * 0.35;
          es.rig.leftLeg.rotation.x = sw;
          es.rig.rightLeg.rotation.x = -sw;
        }
        es.rig.rightArm.rotation.x = -0.65;
      }

      es.rig.root.position.set(es.x, groundHeightAt(es.x, es.z), es.z);
      es.rig.root.rotation.y = es.rotY;
    }
  }

  private updateTurrets(dt: number): void {
    for (const t of this.turrets) {
      if (t.fireCooldown > 0) t.fireCooldown -= dt;
      if (t.flashTimer > 0) {
        t.flashTimer -= dt;
        t.rig.muzzleFlash.visible = t.flashTimer > 0;
      }

      let bestDist = 28;
      let tx = 0;
      let tz = 0;
      let found = false;

      // Turrets prioritize raiding enemy soldiers first!
      for (const es of this.enemySoldiers) {
        if (es.dead) continue;
        const d = Math.hypot(es.x - t.x, es.z - t.z);
        if (d < bestDist) {
          bestDist = d;
          tx = es.x;
          tz = es.z;
          found = true;
        }
      }
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - t.x, e.z - t.z);
        if (d < bestDist) {
          bestDist = d;
          tx = e.x;
          tz = e.z;
          found = true;
        }
      }
      for (const r of this.rivals) {
        if (r.captured || !r.guardAlive) continue;
        const d = Math.hypot(r.guardX - t.x, r.guardZ - t.z);
        if (d < bestDist) {
          bestDist = d;
          tx = r.guardX;
          tz = r.guardZ;
          found = true;
        }
      }

      if (found) {
        const dx = tx - t.x;
        const dz = tz - t.z;
        const ang = Math.atan2(dx, dz);
        t.rig.headPivot.rotation.y = ang;
        if (t.fireCooldown <= 0) {
          t.fireCooldown = 0.25;
          t.flashTimer = 0.06;
          t.rig.muzzleFlash.visible = true;
          this.spawnBullet(
            t.x + Math.sin(ang) * 1.8,
            groundHeightAt(t.x, t.z) + 3.6,
            t.z + Math.cos(ang) * 1.8,
            dx,
            dz,
            46,
            26,
            0xfbbf24,
            true,
            false
          );
          audio.playGunshot('turret');
        }
      } else {
        t.rig.headPivot.rotation.y += dt * 0.45;
      }
    }
  }

  private updateBullets(dt: number): void {
    const wallActive = this.wallBuilt && this.wallHp > 0;
    const wallRadius = 7.4;
    let dirty = false;

    for (let i = 0; i < this.MAX_BULLETS; i++) {
      const b = this.bullets[i];
      if (!b.active) continue;
      dirty = true;
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      let hit = false;
      if (b.fromPlayer) {
        for (const es of this.enemySoldiers) {
          if (es.dead) continue;
          if (Math.hypot(es.x - b.x, es.z - b.z) < 0.95) {
            this.damageEnemySoldier(es, b.damage);
            hit = true;
            break;
          }
        }
        if (!hit) {
          for (const e of this.enemies) {
            if (e.dead) continue;
            if (Math.hypot(e.x - b.x, e.z - b.z) < e.radius + 0.55) {
              this.damageEnemy(e, b.damage);
              hit = true;
              break;
            }
          }
        }
        if (!hit) {
          for (const r of this.rivals) {
            if (r.captured) continue;
            if (r.guardAlive && Math.hypot(r.guardX - b.x, r.guardZ - b.z) < 0.95) {
              this.damageRivalGuard(r, b.damage);
              hit = true;
              break;
            }
            if (Math.hypot(r.x - b.x, r.z - b.z) < 2.8) {
              this.damageRivalBase(r, Math.round(b.damage * (r.guardAlive ? 0.6 : 1.25)));
              hit = true;
              break;
            }
          }
        }
      } else if (b.fromEnemy) {
        // Enemy bullets can strike destructible wall, player's soldiers, or the player!
        const distHome = Math.hypot(b.x - HOME_PLOT.x, b.z - HOME_PLOT.z);
        if (wallActive && Math.abs(distHome - wallRadius) < 0.55) {
          this.damageWall(Math.round(b.damage * 0.7), b.x, b.z);
          hit = true;
        }
        if (!hit) {
          for (const s of this.soldiers) {
            if (s.dead) continue;
            if (Math.hypot(s.x - b.x, s.z - b.z) < 0.85) {
              this.damageDefenderSoldier(s, b.damage);
              hit = true;
              break;
            }
          }
        }
        if (!hit && Math.hypot(this.playerX - b.x, this.playerZ - b.z) < 0.82) {
          this.damagePlayer(b.damage, 'combat');
          hit = true;
        }
      }

      if (hit || b.life <= 0) {
        b.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.bulletMesh.setMatrixAt(i, _dummy.matrix);
      } else {
        _dummy.position.set(b.x, b.y, b.z);
        _dummy.rotation.set(0, Math.atan2(b.vx, b.vz), 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.bulletMesh.setMatrixAt(i, _dummy.matrix);
        this.bulletMesh.setColorAt(i, b.color);
      }
    }
    if (dirty) {
      this.bulletMesh.instanceMatrix.needsUpdate = true;
      if (this.bulletMesh.instanceColor) this.bulletMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateRemotePeersVisuals(dt: number): void {
    this.remotePeers.forEach((entry) => {
      const p = entry.state;
      const root = entry.rig.root;
      const dx = p.x - root.position.x;
      const dz = p.z - root.position.z;
      const dist = Math.hypot(dx, dz);
      root.position.x = THREE.MathUtils.damp(root.position.x, p.x, 10, dt);
      root.position.z = THREE.MathUtils.damp(root.position.z, p.z, 10, dt);
      root.position.y = groundHeightAt(root.position.x, root.position.z);
      root.rotation.y = p.rotY;

      if (dist > 0.08) {
        entry.animPhase += dt * 10;
        const sw = Math.sin(entry.animPhase) * 0.5;
        entry.rig.leftLeg.rotation.x = sw;
        entry.rig.rightLeg.rotation.x = -sw;
      } else {
        entry.rig.leftLeg.rotation.x = 0;
        entry.rig.rightLeg.rotation.x = 0;
      }
    });
  }

  private isPlayerInWarmShelter(): boolean {
    if (
      this.shelterStage >= 1 &&
      Math.hypot(this.playerX - HOME_PLOT.x, this.playerZ - HOME_PLOT.z) <
        (this.shelterStage >= 4 ? 8.2 : 5.0)
    ) {
      return true;
    }
    for (const r of this.rivals) {
      if (r.captured && Math.hypot(this.playerX - r.x, this.playerZ - r.z) < 7.5) {
        return true;
      }
    }
    return false;
  }

  private damageWall(dmg: number, ax: number, az: number): void {
    if (!this.wallBuilt || this.wallHp <= 0) return;
    this.wallHp = Math.max(0, this.wallHp - dmg);
    const ratio = this.wallHp / this.wallMaxHp;
    this.wallRig.applyHealthRatio(ratio);
    this.spawnParticles(ax, 1.3, az, 0x9c6e3b, 6, 3.6);
    if (this.wallHp <= 0) {
      this.wallBuilt = false;
      this.wallRig.root.visible = false;
      audio.playWallHit(true);
      this.shake(0.32, 0.3);
      this.showToast('تحطم السور الدفاعي! يمكنك إعادة بنائه من المتجر');
    } else {
      audio.playWallHit(false);
    }
  }

  private updateEnemies(dt: number): void {
    const wallActive = this.wallBuilt && this.wallHp > 0;
    const wallRadius = 7.4;

    for (const e of this.enemies) {
      if (e.dead) {
        e.respawnTimer -= dt;
        if (e.respawnTimer <= 0) {
          e.dead = false;
          e.hp = e.maxHp;
          e.x = e.homeX;
          e.z = e.homeZ;
          e.rig.root.visible = true;
        }
        continue;
      }

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        const hex = e.hitFlash > 0 ? 0xff4444 : 0x000000;
        e.rig.flashMaterials.forEach((m) => m.emissive.setHex(hex));
      }
      if (e.attackCooldown > 0) e.attackCooldown -= dt;

      const dx = this.playerX - e.x;
      const dz = this.playerZ - e.z;
      const dist = Math.hypot(dx, dz);
      const distFromHome = Math.hypot(e.x - HOME_PLOT.x, e.z - HOME_PLOT.z);
      const playerInsideWall = Math.hypot(this.playerX, this.playerZ) < wallRadius;
      const aggroRange = e.kind === 'bear' ? 16 : 14.5 + this.blizzardIntensity * 3;
      const attackRange = e.kind === 'bear' ? 2.5 : 1.95;

      // Destructible Wall interception: predators attack the wall first!
      const blockedByWall = wallActive && distFromHome > wallRadius && distFromHome < wallRadius + 1.8 && playerInsideWall;

      if (e.state === 'windup') {
        e.stateTimer -= dt;
        e.rig.body.position.y = e.kind === 'bear' ? 0.9 : 0.56;
        e.rig.flashMaterials.forEach((m) => m.emissive.setHex(0x882222));
        if (e.stateTimer <= 0) {
          e.state = 'attack';
          e.stateTimer = 0.2;
          e.rig.flashMaterials.forEach((m) => m.emissive.setHex(0x000000));
          if (blockedByWall) {
            this.damageWall(e.kind === 'bear' ? 26 : 14, e.x, e.z);
          } else if (dist < attackRange + 0.95) {
            this.damagePlayer(e.damage, 'combat');
          }
          e.attackCooldown = e.kind === 'bear' ? 1.75 : 1.25;
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        e.rig.body.position.y = e.kind === 'bear' ? 1.05 : 0.72;
        if (e.stateTimer <= 0) e.state = 'recover';
      } else if (e.state === 'recover') {
        if (e.attackCooldown <= 0.35) e.state = 'chase';
      } else if (blockedByWall) {
        e.rotY = Math.atan2(-e.x, -e.z);
        if (e.attackCooldown <= 0) {
          e.state = 'windup';
          e.stateTimer = e.kind === 'bear' ? 0.5 : 0.4;
        }
      } else if (dist < aggroRange) {
        if (e.state !== 'chase') {
          e.state = 'chase';
          if (e.kind === 'wolf' && Math.random() < 0.55) audio.playWolfGrowl();
        }
        e.rotY = Math.atan2(dx, dz);
        if (dist <= attackRange && e.attackCooldown <= 0) {
          e.state = 'windup';
          e.stateTimer = e.kind === 'bear' ? 0.55 : 0.42;
        } else if (dist > attackRange * 0.75) {
          const nx = e.x + (dx / dist) * e.speed * dt;
          const nz = e.z + (dz / dist) * e.speed * dt;
          // Stop cleanly outside intact perimeter wall
          if (wallActive && playerInsideWall && Math.hypot(nx, nz) < wallRadius + 0.9) {
            e.state = 'windup';
            e.stateTimer = 0.42;
          } else if (isOnWalkableLand(nx, nz)) {
            e.x = nx;
            e.z = nz;
          }
          e.animPhase += dt * (e.kind === 'bear' ? 7 : 11);
        }
      } else {
        e.state = 'patrol';
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.stateTimer = 2.5 + Math.random() * 2.5;
          e.rotY = Math.random() * Math.PI * 2;
        }
        const px = e.x + Math.sin(e.rotY) * (e.speed * 0.32) * dt;
        const pz = e.z + Math.cos(e.rotY) * (e.speed * 0.32) * dt;
        if (Math.hypot(px - e.homeX, pz - e.homeZ) < 10 && Math.hypot(px, pz) > (wallActive ? 9.6 : 7.5) && isOnWalkableLand(px, pz)) {
          e.x = px;
          e.z = pz;
        } else {
          e.rotY = Math.atan2(e.homeX - e.x, e.homeZ - e.z);
        }
        e.animPhase += dt * 4.5;
      }

      const sw = Math.sin(e.animPhase) * 0.5;
      e.rig.legs[0].rotation.x = sw;
      e.rig.legs[3].rotation.x = sw;
      e.rig.legs[1].rotation.x = -sw;
      e.rig.legs[2].rotation.x = -sw;
      if (e.rig.tail) e.rig.tail.rotation.z = Math.sin(this.elapsedTime * 6 + e.id) * 0.25;

      e.rig.root.position.set(e.x, groundHeightAt(e.x, e.z), e.z);
      e.rig.root.rotation.y = e.rotY;
    }
  }

  private updateRivals(dt: number): void {
    for (const r of this.rivals) {
      r.shelterRig.bannerCloth.rotation.y =
        Math.sin(this.elapsedTime * 3.8 + r.x) * (0.18 + this.blizzardIntensity * 0.25);
      if (r.captured) {
        r.shelterRig.flameGroup.scale.set(1, 0.9 + Math.sin(this.elapsedTime * 12) * 0.14, 1);
        continue;
      }
      if (!r.guardAlive || !r.guardRig) continue;

      if (r.guardHitFlash > 0) {
        r.guardHitFlash -= dt;
        const hex = r.guardHitFlash > 0 ? 0xff4444 : 0x000000;
        r.guardRig.flashMaterials.forEach((m) => m.emissive.setHex(hex));
      }
      if (r.guardCooldown > 0) r.guardCooldown -= dt;

      const dx = this.playerX - r.guardX;
      const dz = this.playerZ - r.guardZ;
      const dist = Math.hypot(dx, dz);
      const distFromBase = Math.hypot(r.guardX - r.x, r.guardZ - r.z);

      if (r.guardState === 'windup') {
        r.guardTimer -= dt;
        r.guardRig.rightArm.rotation.x = -1.6;
        if (r.guardTimer <= 0) {
          r.guardState = 'recover';
          r.guardSwing = 0.24;
          r.guardCooldown = 1.45;
          if (dist < 3.1) {
            this.damagePlayer(10 + this.level * 2.5, 'combat');
          }
        }
      } else if (dist < 14 && distFromBase < 16) {
        r.guardRotY = Math.atan2(dx, dz);
        if (dist <= 2.7 && r.guardCooldown <= 0) {
          r.guardState = 'windup';
          r.guardTimer = 0.48;
        } else if (dist > 2.2) {
          const spd = 3.9 + Math.min(1.4, this.level * 0.15);
          const gnx = r.guardX + (dx / dist) * spd * dt;
          const gnz = r.guardZ + (dz / dist) * spd * dt;
          if (isOnWalkableLand(gnx, gnz)) {
            r.guardX = gnx;
            r.guardZ = gnz;
          }
          r.guardAnimPhase += dt * 8.5;
        }
      } else {
        const ang = this.elapsedTime * 0.45 + r.x;
        const tx = r.x + Math.cos(ang) * 5.2;
        const tz = r.z + Math.sin(ang) * 5.2;
        const pdx = tx - r.guardX;
        const pdz = tz - r.guardZ;
        const pdist = Math.hypot(pdx, pdz);
        if (pdist > 0.3) {
          r.guardX += (pdx / pdist) * 2.4 * dt;
          r.guardZ += (pdz / pdist) * 2.4 * dt;
          r.guardRotY = Math.atan2(pdx, pdz);
          r.guardAnimPhase += dt * 5;
        }
      }

      const lsw = Math.sin(r.guardAnimPhase) * 0.45;
      r.guardRig.leftLeg.rotation.x = lsw;
      r.guardRig.rightLeg.rotation.x = -lsw;
      if (r.guardSwing > 0) {
        r.guardSwing -= dt;
        r.guardRig.rightArm.rotation.x = -0.35 + Math.sin((r.guardSwing / 0.24) * Math.PI) * -1.4;
      } else if (r.guardState !== 'windup') {
        r.guardRig.rightArm.rotation.x = -0.4;
      }

      r.guardRig.root.position.set(r.guardX, groundHeightAt(r.guardX, r.guardZ), r.guardZ);
      r.guardRig.root.rotation.y = r.guardRotY;
    }
  }

  private damagePlayer(rawDmg: number, reason: 'cold' | 'combat'): void {
    const outfitSpec = OUTFIT_CATALOG.find((o) => o.id === this.activeOutfit);
    const outfitBonus = outfitSpec ? outfitSpec.coatArmorBonus * 0.5 : 0;
    const mitigation = Math.min(
      0.58,
      (this.upgrades.coatLevel - 1) * 0.08 + this.shelterStage * 0.03 + outfitBonus
    );
    const dmg = Math.max(3, Math.round(rawDmg * (1 - mitigation)));
    this.playerHp = Math.max(0, this.playerHp - dmg);
    this.playerHitFlash = 0.2;
    this.damageFlash = 0.85;
    this.shake(0.28, 0.25);
    audio.playPlayerHurt();
    this.addCallout(`-${dmg}`, '#ef4444', this.playerX, 2.5, this.playerZ);
    if (this.playerHp <= 0) {
      this.triggerGameOver(reason);
    }
  }

  private triggerGameOver(reason: 'cold' | 'combat'): void {
    this.failReason = reason;
    this.phase = 'gameOver';
    this.keys.clear();
    this.joyX = 0;
    this.joyY = 0;
    this.actionHeld = false;
    this.persistState();
    this.emitHud();
  }

  private updateSnow(dt: number): void {
    const pos = this.snowPositions;
    const count = pos.length / 3;
    const windX = 1.8 + this.blizzardIntensity * 12.5;
    const windZ = 0.6 + this.blizzardIntensity * 4.5;
    const fall = 3.2 + this.blizzardIntensity * 6.5;

    for (let i = 0; i < count; i++) {
      let x = pos[i * 3] + windX * dt;
      let y = pos[i * 3 + 1] - fall * dt;
      let z = pos[i * 3 + 2] + windZ * dt;
      if (y < 0) y = 22 + Math.random() * 4;
      if (x > 31) x -= 62;
      if (z > 31) z -= 62;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
    }
    this.snowPoints.position.set(this.playerX, 0, this.playerZ);
    (this.snowPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.snowPoints.material as THREE.PointsMaterial).size = 0.34 + this.blizzardIntensity * 0.24;
  }

  private updateParticles(dt: number): void {
    let anyDirty = false;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(this.elapsedTime * 5 + i, i, this.elapsedTime * 3);
      _dummy.scale.setScalar(p.size * ratio);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateCamera(dt: number): void {
    this.skyDome.position.set(this.playerX, 0, this.playerZ);

    if (this.phase === 'title') {
      this.playerRig.root.visible = true;
      this.fpGroup.visible = false;
      const ang = this.elapsedTime * 0.16;
      const radius = 14.5;
      _v3.set(
        Math.sin(ang) * radius,
        6.2 + Math.sin(ang * 0.6) * 0.8,
        Math.cos(ang) * radius + 1.5
      );
      this.camera.position.lerp(_v3, Math.min(1, dt * 3));
      this.camera.lookAt(0, 1.9, 1.5);
      this.sunLight.position.set(32, 24, 18);
      this.sunLight.target.position.set(0, 0, 0);
      this.sunLight.target.updateMatrixWorld();
      return;
    }

    let sx = 0;
    let sy = 0;
    if (this.shakeTimer > 0) {
      const s = this.shakeIntensity * (this.shakeTimer / 0.25);
      sx = (Math.random() - 0.5) * s * 1.4;
      sy = (Math.random() - 0.5) * s * 1.4;
    }

    if (this.cameraMode === 'first' && this.phase === 'playing') {
      this.playerRig.root.visible = false;
      this.fpGroup.visible = true;
      this.syncFirstPersonTool();

      const moving =
        this.keys.has('w') ||
        this.keys.has('s') ||
        this.keys.has('a') ||
        this.keys.has('d') ||
        this.keys.has('arrowup') ||
        this.keys.has('arrowdown') ||
        this.keys.has('arrowleft') ||
        this.keys.has('arrowright') ||
        Math.hypot(this.joyX, this.joyY) > 0.12;

      const eyeY =
        (this.inBoat ? OCEAN_LEVEL + 0.62 : groundHeightAt(this.playerX, this.playerZ)) +
        1.68 +
        (moving ? Math.abs(Math.cos(this.playerAnimPhase)) * 0.065 : Math.sin(this.playerAnimPhase) * 0.015);

      this.camera.position.set(this.playerX + sx * 0.4, eyeY + sy * 0.4, this.playerZ);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.cameraYawOffset;
      this.camera.rotation.x = this.cameraPitch;
      this.camera.rotation.z = 0;

      // Animate first-person viewmodel bob, gun recoil kick, and melee swing
      const isGun = Boolean(TOOL_SPECS[this.activeTool].isGun);
      const bobX = moving ? Math.sin(this.playerAnimPhase * 0.5) * 0.026 : Math.sin(this.elapsedTime * 1.5) * 0.004;
      const bobY = moving ? Math.abs(Math.cos(this.playerAnimPhase * 0.5)) * 0.022 : Math.cos(this.elapsedTime * 1.5) * 0.004;

      if (isGun) {
        const kickZ = this.swingTimer > 0 ? this.swingTimer * 0.52 : 0;
        const kickXRot = this.swingTimer > 0 ? this.swingTimer * 0.45 : 0;
        this.fpGroup.position.set(0.27 + bobX, -0.25 - bobY, -0.44 + kickZ);
        this.fpGroup.rotation.set(0.02 + kickXRot, -0.04, 0);
        this.fpMuzzleFlash.visible = this.muzzleTimer > 0;
      } else {
        const sw = this.swingTimer > 0 ? Math.sin((1 - this.swingTimer / 0.24) * Math.PI) : 0;
        this.fpGroup.position.set(0.34 + bobX - sw * 0.14, -0.28 - bobY - sw * 0.05, -0.52 - sw * 0.08);
        this.fpGroup.rotation.set(-0.26 - sw * 0.85, -0.2 + sw * 0.25, 0.1 + sw * 0.4);
        this.fpMuzzleFlash.visible = false;
      }
    } else {
      this.playerRig.root.visible = true;
      this.fpGroup.visible = false;

      const isMobilePortrait = this.container.clientWidth < 680;
      const dist = this.inBoat ? (isMobilePortrait ? 20.5 : 17.5) : (isMobilePortrait ? 15.8 : 13.5);
      const height = this.inBoat ? (isMobilePortrait ? 12.8 : 10.6) : (isMobilePortrait ? 10.2 : 8.4);

      const focusY = this.inBoat ? OCEAN_LEVEL + 0.8 : groundHeightAt(this.playerX, this.playerZ);
      const tx = this.playerX + Math.sin(this.cameraYawOffset) * dist;
      const tz = this.playerZ + Math.cos(this.cameraYawOffset) * dist;
      const ty = focusY + height;

      _v3.set(tx, ty, tz);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _v3.x, 7, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _v3.y, 7, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _v3.z, 7, dt);

      _v3CamTarget.set(this.playerX + sx, focusY + 1.35 + sy, this.playerZ);
      this.camera.lookAt(_v3CamTarget);
    }

    this.sunLight.position.set(this.playerX + 32, 24, this.playerZ + 18);
    this.sunLight.target.position.set(this.playerX, 0, this.playerZ);
    this.sunLight.target.updateMatrixWorld();
  }

  private computeActionPrompt(): ActionPrompt | null {
    if (this.phase !== 'playing') return null;

    if (this.inBoat) {
      return findNearestLandSpot(this.boatX, this.boatZ)
        ? { label: 'انزل للشاطئ', kind: 'disembark', canDo: true }
        : null;
    }
    if (this.boatOwned && Math.hypot(this.playerX - this.boatX, this.playerZ - this.boatZ) <= 8.2) {
      return { label: 'اركب المركب', kind: 'board', canDo: true };
    }

    for (const r of this.rivals) {
      if (!r.captured && Math.hypot(r.x - this.playerX, r.z - this.playerZ) < 7.2) {
        return {
          label: r.guardAlive ? `قاتل ${r.name}` : `حطّم المأوى`,
          kind: 'capture',
          canDo: true,
        };
      }
    }
    for (const e of this.enemies) {
      if (!e.dead && Math.hypot(e.x - this.playerX, e.z - this.playerZ) < 4.5) {
        return {
          label: e.kind === 'bear' ? 'هاجم الدب' : 'هاجم الذئب',
          kind: 'attack',
          canDo: true,
        };
      }
    }
    for (const n of this.nodes) {
      if (!n.depleted && Math.hypot(n.x - this.playerX, n.z - this.playerZ) < 3.6) {
        if (n.kind === 'tree') return { label: 'اقطع الخشب', kind: 'gather', canDo: true };
        if (n.kind === 'rock') return { label: 'اكسر الحجر', kind: 'gather', canDo: true };
        return { label: 'افتح الصندوق', kind: 'loot', canDo: true };
      }
    }
    if (this.shelterStage < SHELTER_STAGES.length - 1) {
      const next = SHELTER_STAGES[this.shelterStage + 1];
      const canBuild =
        this.resources.wood >= next.wood &&
        this.resources.stone >= next.stone &&
        this.resources.fur >= next.fur;
      if (Math.hypot(this.playerX, this.playerZ) < 9 || canBuild) {
        return {
          label: `ابنِ: ${next.shortLabel}`,
          kind: 'build',
          canDo: canBuild,
        };
      }
    }
    return null;
  }

  private emitHud(): void {
    const goal = getLevelGoal(this.level);

    const minimapEntities: MinimapEntity[] = [
      { x: HOME_PLOT.x, z: HOME_PLOT.z, kind: 'home' },
    ];
    if (this.boatOwned) {
      minimapEntities.push({ x: this.boatX, z: this.boatZ, kind: 'boat' });
    }
    for (const r of this.rivals) {
      minimapEntities.push({
        x: r.x,
        z: r.z,
        kind: r.isIsland
          ? r.captured
            ? 'islandRivalCaptured'
            : 'islandRival'
          : r.captured
          ? 'rivalCaptured'
          : 'rival',
        label: r.name,
      });
    }
    for (const s of this.soldiers) {
      if (!s.dead) {
        minimapEntities.push({ x: s.x, z: s.z, kind: 'soldier' });
      }
    }
    for (const es of this.enemySoldiers) {
      if (es.dead) continue;
      if (es.raiding || Math.hypot(es.x - this.playerX, es.z - this.playerZ) < 42) {
        minimapEntities.push({ x: es.x, z: es.z, kind: 'enemySoldier' });
      }
    }
    this.remotePeers.forEach((entry) => {
      minimapEntities.push({ x: entry.state.x, z: entry.state.z, kind: 'friend', label: entry.state.name });
    });
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - this.playerX, e.z - this.playerZ) < 34) {
        minimapEntities.push({ x: e.x, z: e.z, kind: e.kind });
      }
    }
    for (const n of this.nodes) {
      if (!n.depleted && n.kind === 'crate') {
        minimapEntities.push({ x: n.x, z: n.z, kind: 'crate' });
      }
    }

    const rivalMarkers: RivalHudMarker[] = this.rivals.map((r) => {
      _proj.set(r.x, groundHeightAt(r.x, r.z) + 5.6, r.z).project(this.camera);
      const visible =
        _proj.z > -1 && _proj.z < 1 && _proj.x > -1.05 && _proj.x < 1.05 && _proj.y > -1.05 && _proj.y < 1.05;
      return {
        id: r.id,
        name: r.name,
        screenX: (_proj.x * 0.5 + 0.5) * 100,
        screenY: (-_proj.y * 0.5 + 0.5) * 100,
        visible,
        captured: r.captured,
        hp: Math.round(r.hp),
        maxHp: r.maxHp,
        distance: Math.round(Math.hypot(r.x - this.playerX, r.z - this.playerZ)),
        stage: r.stage,
      };
    });

    const remotePlayerMarkers: RemotePlayerMarker[] = [];
    this.remotePeers.forEach((entry) => {
      const p = entry.state;
      _proj.set(entry.rig.root.position.x, entry.rig.root.position.y + 2.6, entry.rig.root.position.z).project(this.camera);
      const visible =
        _proj.z > -1 && _proj.z < 1 && _proj.x > -1.05 && _proj.x < 1.05 && _proj.y > -1.05 && _proj.y < 1.05;
      remotePlayerMarkers.push({
        id: p.id,
        name: p.name,
        screenX: (_proj.x * 0.5 + 0.5) * 100,
        screenY: (-_proj.y * 0.5 + 0.5) * 100,
        visible,
        hp: p.hp,
        distance: Math.round(Math.hypot(p.x - this.playerX, p.z - this.playerZ)),
      });
    });

    const screenCallouts: FloatingCallout[] = this.callouts.map((c) => {
      _proj.set(c.wx, c.wy, c.wz).project(this.camera);
      return {
        id: c.id,
        text: c.text,
        color: c.color,
        x: (_proj.x * 0.5 + 0.5) * 100,
        y: (-_proj.y * 0.5 + 0.5) * 100,
      };
    });

    const mCounts = this.getMainlandCaptureCounts();
    const iCounts = this.getIslandCaptureCounts();
    const nearBoat =
      this.boatOwned && !this.inBoat && Math.hypot(this.playerX - this.boatX, this.playerZ - this.boatZ) <= 8.2;
    const canDisembark = this.inBoat && Boolean(findNearestLandSpot(this.boatX, this.boatZ));

    this.cb.onHud({
      phase: this.phase,
      level: this.level,
      playerName: this.playerName,
      gender: this.gender,
      hp: Math.round(this.playerHp),
      maxHp: this.maxHp,
      warmth: Math.round(this.warmth),
      maxWarmth: this.maxWarmth,
      score: this.score,
      coins: this.coins,
      resources: { ...this.resources },
      activeTool: this.activeTool,
      ownedTools: [...this.ownedTools],
      ownedOutfits: [...this.ownedOutfits],
      activeOutfit: this.activeOutfit,
      soldiersCount: this.soldiers.length,
      turretsCount: this.turrets.length,
      wallBuilt: this.wallBuilt,
      wallHp: Math.round(this.wallHp),
      wallMaxHp: this.wallMaxHp,
      shelterStage: this.shelterStage,
      inWarmZone: this.isPlayerInWarmShelter(),
      isBlizzard: this.isBlizzard,
      blizzardIntensity: this.blizzardIntensity,
      stormCountdown: Math.max(0, Math.round(this.stormCycleTimer)),
      kills: this.kills,
      targetKills: goal.targetKills,
      captured: this.capturedThisLevel,
      targetCaptures: goal.targetCaptures,
      targetShelterStage: goal.targetShelterStage,
      upgrades: { ...this.upgrades },
      actionPrompt: this.computeActionPrompt(),
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerRotY: this.playerRotY,
      minimapEntities,
      rivalMarkers,
      remotePlayerMarkers,
      callouts: screenCallouts,
      muted: audio.isMuted(),
      musicMuted: audio.isMusicMuted(),
      damageFlash: this.damageFlash,
      failReason: this.failReason,
      levelRewardCoins: this.levelRewardCoins,
      levelRewardScore: this.levelRewardScore,
      totalCapturedAllTime: this.totalCapturedAllTime,
      toastText: this.toastText,
      cameraMode: this.cameraMode,
      soldierOrder: this.soldierOrder,
      enemySoldiersAlive: this.enemySoldiers.filter((es) => !es.dead).length,
      musicTrack: audio.getTrack(),
      boatOwned: this.boatOwned,
      boatUnlocked: this.isBoatUnlocked(),
      inBoat: this.inBoat,
      nearBoat,
      canDisembark,
      mainlandCaptured: mCounts.captured,
      mainlandTotal: mCounts.total,
      islandsCaptured: iCounts.captured,
      islandsTotal: iCounts.total,
      boatX: this.boatX,
      boatZ: this.boatZ,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    if (this.orientationTimer !== null) {
      window.clearTimeout(this.orientationTimer);
      this.orientationTimer = null;
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientationChange);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('pointermove', this.handlePointerMove);
    canvas.removeEventListener('pointerup', this.handlePointerUp);
    canvas.removeEventListener('pointercancel', this.handlePointerUp);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);

    audio.dispose();
    this.mats.dispose();
    this.tex.dispose();
    this.renderer.dispose();
  }
}
