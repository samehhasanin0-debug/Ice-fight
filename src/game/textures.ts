import * as THREE from 'three';

export interface ProceduralTextures {
  snowAlbedo: THREE.CanvasTexture;
  snowNormal: THREE.CanvasTexture;
  snowRoughness: THREE.CanvasTexture;
  barkAlbedo: THREE.CanvasTexture;
  logWallAlbedo: THREE.CanvasTexture;
  logWallNormal: THREE.CanvasTexture;
  rockAlbedo: THREE.CanvasTexture;
  rockNormal: THREE.CanvasTexture;
  iceLakeAlbedo: THREE.CanvasTexture;
  snowflakeSprite: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  warmRingDecal: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Converts a grayscale height canvas into a crisp tangent-space Normal Map.
 */
function heightCanvasToNormalCanvas(src: HTMLCanvasElement, strength = 2.2): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const sCtx = src.getContext('2d')!;
  const srcData = sCtx.getImageData(0, 0, w, h).data;

  const [out, oCtx] = makeCanvas(w, h);
  const outImg = oCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return srcData[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  oCtx.putImageData(outImg, 0, 0);
  return out;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const textures: THREE.Texture[] = [];

  const finalize = (canvas: HTMLCanvasElement, isColor: boolean, repeatX = 1, repeatY = 1) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = Math.min(8, maxAnisotropy);
    tex.needsUpdate = true;
    textures.push(tex);
    return tex;
  };

  // 1. Snow Albedo + Height + Roughness (sculpted wind drifts + crystal sparkle)
  const [snowC, snowCtx] = makeCanvas(512, 512);
  const [snowHC, snowHCtx] = makeCanvas(256, 256);
  const [snowRC, snowRCtx] = makeCanvas(256, 256);
  snowCtx.fillStyle = '#e2ebf4';
  snowCtx.fillRect(0, 0, 512, 512);
  snowHCtx.fillStyle = '#808080';
  snowHCtx.fillRect(0, 0, 256, 256);
  snowRCtx.fillStyle = '#c8c8c8'; // matte snow base
  snowRCtx.fillRect(0, 0, 256, 256);

  const randSnow = seededRand(101);
  for (let i = 0; i < 85; i++) {
    const x = randSnow() * 512;
    const y = randSnow() * 512;
    const rx = 44 + randSnow() * 120;
    const ry = 14 + randSnow() * 34;
    const g = snowCtx.createRadialGradient(x, y, 2, x, y, rx);
    const bright = i % 2 === 0;
    g.addColorStop(0, bright ? 'rgba(255,255,255,0.45)' : 'rgba(154,183,214,0.34)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    snowCtx.save();
    snowCtx.translate(x, y);
    snowCtx.scale(1, ry / rx);
    snowCtx.fillStyle = g;
    snowCtx.beginPath();
    snowCtx.arc(0, 0, rx, 0, Math.PI * 2);
    snowCtx.fill();
    snowCtx.restore();

    const hg = snowHCtx.createRadialGradient(x * 0.5, y * 0.5, 1, x * 0.5, y * 0.5, rx * 0.5);
    const hv = bright ? 225 : 55;
    hg.addColorStop(0, `rgba(${hv},${hv},${hv},0.48)`);
    hg.addColorStop(1, 'rgba(128,128,128,0)');
    snowHCtx.save();
    snowHCtx.translate(x * 0.5, y * 0.5);
    snowHCtx.scale(1, ry / rx);
    snowHCtx.fillStyle = hg;
    snowHCtx.beginPath();
    snowHCtx.arc(0, 0, rx * 0.5, 0, Math.PI * 2);
    snowHCtx.fill();
    snowHCtx.restore();
  }
  // Tiny reflective ice sparkles in albedo & roughness map
  for (let i = 0; i < 1200; i++) {
    const x = randSnow() * 512;
    const y = randSnow() * 512;
    snowCtx.fillStyle = randSnow() > 0.3 ? 'rgba(255,255,255,0.85)' : 'rgba(140,175,212,0.45)';
    snowCtx.fillRect(x, y, 1.7, 1.7);
    if (i % 3 === 0) {
      snowRCtx.fillStyle = '#383838'; // glossy crystal speck
      snowRCtx.fillRect(x * 0.5, y * 0.5, 1.8, 1.8);
    }
  }
  const snowAlbedo = finalize(snowC, true, 18, 18);
  const snowNormal = finalize(heightCanvasToNormalCanvas(snowHC, 3.0), false, 18, 18);
  const snowRoughness = finalize(snowRC, false, 18, 18);

  // 2. Pine Bark
  const [barkC, barkCtx] = makeCanvas(256, 256);
  barkCtx.fillStyle = '#4a3322';
  barkCtx.fillRect(0, 0, 256, 256);
  const randBark = seededRand(303);
  for (let i = 0; i < 220; i++) {
    const x = randBark() * 256;
    const w = 1.5 + randBark() * 6;
    barkCtx.fillStyle = randBark() > 0.45 ? 'rgba(32,20,12,0.72)' : 'rgba(112,78,50,0.48)';
    barkCtx.fillRect(x, 0, w, 256);
  }
  const barkAlbedo = finalize(barkC, true, 1, 2);

  // 3. Log Wall Albedo + Normal
  const [logC, logCtx] = makeCanvas(512, 512);
  const [logHC, logHCtx] = makeCanvas(256, 256);
  const logs = 6;
  const lh = 512 / logs;
  const lhh = 256 / logs;
  const randLog = seededRand(404);
  for (let i = 0; i < logs; i++) {
    const y = i * lh;
    const g = logCtx.createLinearGradient(0, y, 0, y + lh);
    const tint = Math.floor((randLog() - 0.5) * 18);
    g.addColorStop(0, `rgb(${62 + tint},${38 + tint},${20 + tint})`);
    g.addColorStop(0.28, `rgb(${136 + tint},${90 + tint},${50 + tint})`);
    g.addColorStop(0.65, `rgb(${108 + tint},${68 + tint},${36 + tint})`);
    g.addColorStop(0.92, `rgb(${48 + tint},${30 + tint},${15 + tint})`);
    g.addColorStop(1, '#d6cfc2');
    logCtx.fillStyle = g;
    logCtx.fillRect(0, y, 512, lh);

    const yh = i * lhh;
    const bg = logHCtx.createLinearGradient(0, yh, 0, yh + lhh);
    bg.addColorStop(0, '#101010');
    bg.addColorStop(0.35, '#f0f0f0');
    bg.addColorStop(0.65, '#d0d0d0');
    bg.addColorStop(0.94, '#101010');
    bg.addColorStop(1, '#555555');
    logHCtx.fillStyle = bg;
    logHCtx.fillRect(0, yh, 256, lhh);

    for (let s = 0; s < 26; s++) {
      const sy = y + 6 + randLog() * (lh - 14);
      logCtx.fillStyle = randLog() > 0.5 ? 'rgba(54,32,16,0.28)' : 'rgba(190,140,90,0.18)';
      logCtx.fillRect(0, sy, 512, 1.5);
    }
  }
  const logWallAlbedo = finalize(logC, true, 1, 1);
  const logWallNormal = finalize(heightCanvasToNormalCanvas(logHC, 4.2), false, 1, 1);

  // 4. Granite & Frost Rock Albedo + Normal
  const [rockC, rockCtx] = makeCanvas(256, 256);
  const [rockHC, rockHCtx] = makeCanvas(256, 256);
  rockCtx.fillStyle = '#5a6675';
  rockCtx.fillRect(0, 0, 256, 256);
  rockHCtx.fillStyle = '#808080';
  rockHCtx.fillRect(0, 0, 256, 256);
  const randRock = seededRand(505);
  for (let i = 0; i < 280; i++) {
    const x = randRock() * 256;
    const y = randRock() * 256;
    const s = 4 + randRock() * 22;
    const shade = 55 + Math.floor(randRock() * 88);
    rockCtx.fillStyle = `rgba(${shade},${shade + 8},${shade + 18},0.62)`;
    rockCtx.fillRect(x, y, s, s * 0.7);

    rockHCtx.fillStyle = `rgba(${shade + 20},${shade + 20},${shade + 20},0.6)`;
    rockHCtx.fillRect(x, y, s, s * 0.7);
  }
  for (let i = 0; i < 40; i++) {
    const x = randRock() * 256;
    const y = randRock() * 256;
    rockCtx.fillStyle = 'rgba(220,236,252,0.34)';
    rockCtx.fillRect(x, y, 16 + randRock() * 26, 2);
  }
  const rockAlbedo = finalize(rockC, true, 1, 1);
  const rockNormal = finalize(heightCanvasToNormalCanvas(rockHC, 3.6), false, 1, 1);

  // 5. Frozen Arctic Ice Lake with frost fracture cracks
  const [iceC, iceCtx] = makeCanvas(512, 512);
  const iceG = iceCtx.createRadialGradient(256, 256, 20, 256, 256, 256);
  iceG.addColorStop(0, '#5a99be');
  iceG.addColorStop(0.55, '#8bc1df');
  iceG.addColorStop(0.88, '#c8e3f4');
  iceG.addColorStop(1, '#e6f2fa');
  iceCtx.fillStyle = iceG;
  iceCtx.fillRect(0, 0, 512, 512);
  iceCtx.strokeStyle = 'rgba(255,255,255,0.65)';
  iceCtx.lineWidth = 1.6;
  const randIce = seededRand(606);
  for (let c = 0; c < 18; c++) {
    let x = 90 + randIce() * 332;
    let y = 90 + randIce() * 332;
    iceCtx.beginPath();
    iceCtx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (randIce() - 0.5) * 85;
      y += (randIce() - 0.5) * 85;
      iceCtx.lineTo(x, y);
    }
    iceCtx.stroke();
  }
  const iceLakeAlbedo = finalize(iceC, true, 1, 1);

  // 6. Soft circular snowflake sprite
  const [sfC, sfCtx] = makeCanvas(64, 64);
  const sfg = sfCtx.createRadialGradient(32, 32, 2, 32, 32, 28);
  sfg.addColorStop(0, 'rgba(255,255,255,1)');
  sfg.addColorStop(0.45, 'rgba(235,246,255,0.75)');
  sfg.addColorStop(1, 'rgba(255,255,255,0)');
  sfCtx.fillStyle = sfg;
  sfCtx.fillRect(0, 0, 64, 64);
  const snowflakeSprite = new THREE.CanvasTexture(sfC);
  snowflakeSprite.colorSpace = THREE.SRGBColorSpace;
  textures.push(snowflakeSprite);

  // 7. Rich dark-blue arctic contact shadow
  const [csC, csCtx] = makeCanvas(128, 128);
  const csg = csCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  csg.addColorStop(0, 'rgba(12,26,48,0.68)');
  csg.addColorStop(0.5, 'rgba(16,34,60,0.34)');
  csg.addColorStop(1, 'rgba(16,34,60,0)');
  csCtx.fillStyle = csg;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  textures.push(contactShadow);

  // 8. Warm campfire ring
  const [wrC, wrCtx] = makeCanvas(256, 256);
  const wrg = wrCtx.createRadialGradient(128, 128, 14, 128, 128, 122);
  wrg.addColorStop(0, 'rgba(251,146,60,0.38)');
  wrg.addColorStop(0.65, 'rgba(245,158,11,0.16)');
  wrg.addColorStop(0.88, 'rgba(245,158,11,0.26)');
  wrg.addColorStop(0.95, 'rgba(251,191,36,0.52)');
  wrg.addColorStop(1, 'rgba(251,191,36,0)');
  wrCtx.fillStyle = wrg;
  wrCtx.fillRect(0, 0, 256, 256);
  const warmRingDecal = new THREE.CanvasTexture(wrC);
  warmRingDecal.colorSpace = THREE.SRGBColorSpace;
  textures.push(warmRingDecal);

  return {
    snowAlbedo,
    snowNormal,
    snowRoughness,
    barkAlbedo,
    logWallAlbedo,
    logWallNormal,
    rockAlbedo,
    rockNormal,
    iceLakeAlbedo,
    snowflakeSprite,
    contactShadow,
    warmRingDecal,
    dispose: () => {
      textures.forEach((t) => t.dispose());
    },
  };
}
