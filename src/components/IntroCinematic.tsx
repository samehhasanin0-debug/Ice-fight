import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { audio } from '../game/audio';

interface IntroCinematicProps {
  onComplete: () => void;
}

const TOTAL_DURATION = 11.8;

function clamp(v: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t: number): number {
  const c = clamp(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t: number): number {
  const c = clamp(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t);
}

function addRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

interface SnowFlake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  a: number;
}

interface BearState {
  startX: number;
  endX: number;
  startY: number;
  endY: number;
  phase: number;
  scaleBase: number;
}

/**
 * Pure 2D Canvas cinematic intro sequence (60fps, zero video bloat, works offline on Android 10 WebView):
 * 1) 0.0–2.8s: Studio/platform emblem splash
 * 2) 2.8–5.2s: Pitch dark -> small spotlight circle opens on sleeping man waking up
 * 3) 5.2–7.4s: Man turns head right & left nervously
 * 4) 7.4–10.2s: Spotlight expands wide revealing arctic ice, aurora, mountains & charging polar bears
 * 5) 10.2–11.8s: Man springs up startled in panic -> smooth fade directly into live 3D game
 */
export function IntroCinematic({ onComplete }: IntroCinematicProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const completedRef = useRef(false);
  const mutedRef = useRef(audio.isMuted());
  const [muted, setMuted] = useState(() => audio.isMuted());
  const [subtitle, setSubtitle] = useState('');
  const [subtitleColor, setSubtitleColor] = useState('#e0f2fe');
  const [fadeOut, setFadeOut] = useState(false);

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setFadeOut(true);
    window.setTimeout(() => {
      onComplete();
    }, 320);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      finishIntro();
      return;
    }

    let width = 1280;
    let height = 720;
    const resize = () => {
      width = Math.max(1, window.innerWidth || 1280);
      height = Math.max(1, window.innerHeight || 720);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Pre-generate deterministic snow flakes
    const snow: SnowFlake[] = Array.from({ length: 110 }, (_, i) => ({
      x: ((i * 197) % 1000) / 1000,
      y: ((i * 353) % 1000) / 1000,
      r: 1.1 + (i % 4) * 0.75,
      vy: 0.08 + (i % 5) * 0.032,
      vx: -0.04 - (i % 3) * 0.018,
      a: 0.28 + (i % 5) * 0.13,
    }));

    // 3 charging polar bears coming from left horizon, right horizon, and center-left
    const bears: BearState[] = [
      { startX: -0.36, endX: -0.17, startY: -0.05, endY: 0.05, phase: 0.0, scaleBase: 0.95 },
      { startX: 0.38, endX: 0.18, startY: -0.06, endY: 0.04, phase: 1.9, scaleBase: 1.0 },
      { startX: -0.06, endX: 0.03, startY: -0.09, endY: 0.02, phase: 3.4, scaleBase: 0.88 },
    ];

    let startTime = performance.now();
    let lastTime = startTime;
    let rafId = 0;

    let cueLogo = false;
    let cueBeat1 = false;
    let cueBeat2 = false;
    let cueRoar = false;
    let cueStartle = false;
    let activeSub = '';

    const setSubIfChanged = (text: string, color = '#e0f2fe') => {
      if (activeSub !== text) {
        activeSub = text;
        setSubtitle(text);
        setSubtitleColor(color);
      }
    };

    const drawLogoSplash = (t: number) => {
      // Deep arctic night background
      const bg = ctx.createRadialGradient(
        width * 0.5,
        height * 0.46,
        10,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.75
      );
      bg.addColorStop(0, '#102742');
      bg.addColorStop(0.55, '#071323');
      bg.addColorStop(1, '#02060c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Soft ambient snow
      ctx.fillStyle = '#dbeafe';
      for (let i = 0; i < 45; i++) {
        const f = snow[i];
        ctx.globalAlpha = f.a * 0.35;
        ctx.beginPath();
        ctx.arc(f.x * width, f.y * height, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const fadeIn = easeOutCubic(t / 0.7);
      const fadeOutLogo = t > 2.15 ? 1 - easeInOutCubic((t - 2.15) / 0.65) : 1;
      const alpha = fadeIn * fadeOutLogo;
      const scale = lerp(0.86, 1.0, easeOutCubic(t / 0.9));

      ctx.save();
      ctx.translate(width * 0.5, height * 0.47);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;

      // Glowing emblem aura
      const aura = ctx.createRadialGradient(0, -18, 6, 0, -18, 120);
      aura.addColorStop(0, 'rgba(56,189,248,0.38)');
      aura.addColorStop(0.55, 'rgba(245,158,11,0.12)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -18, 120, 0, Math.PI * 2);
      ctx.fill();

      // Shield hexagon emblem
      ctx.beginPath();
      ctx.moveTo(0, -82);
      ctx.lineTo(54, -52);
      ctx.lineTo(44, 6);
      ctx.lineTo(0, 32);
      ctx.lineTo(-44, 6);
      ctx.lineTo(-54, -52);
      ctx.closePath();
      const shieldGrad = ctx.createLinearGradient(0, -82, 0, 32);
      shieldGrad.addColorStop(0, '#0f2947');
      shieldGrad.addColorStop(1, '#091829');
      ctx.fillStyle = shieldGrad;
      ctx.fill();
      ctx.lineWidth = 3.5;
      const borderGrad = ctx.createLinearGradient(-50, -80, 50, 30);
      borderGrad.addColorStop(0, '#38bdf8');
      borderGrad.addColorStop(0.5, '#f8fafc');
      borderGrad.addColorStop(1, '#f59e0b');
      ctx.strokeStyle = borderGrad;
      ctx.stroke();

      // Stylized twin ice peaks inside shield
      ctx.beginPath();
      ctx.moveTo(-36, -6);
      ctx.lineTo(-10, -48);
      ctx.lineTo(4, -24);
      ctx.lineTo(18, -58);
      ctx.lineTo(36, -6);
      ctx.closePath();
      const peakGrad = ctx.createLinearGradient(0, -58, 0, -6);
      peakGrad.addColorStop(0, '#ffffff');
      peakGrad.addColorStop(1, '#7dd3fc');
      ctx.fillStyle = peakGrad;
      ctx.fill();

      // Amber flame accent at base of peak
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.quadraticCurveTo(14, -8, 0, 14);
      ctx.quadraticCurveTo(-14, -8, 0, -24);
      const flameGrad = ctx.createLinearGradient(0, -24, 0, 14);
      flameGrad.addColorStop(0, '#fef08a');
      flameGrad.addColorStop(0.5, '#f59e0b');
      flameGrad.addColorStop(1, '#ea580c');
      ctx.fillStyle = flameGrad;
      ctx.fill();

      // Moving light sweep across shield
      const sweepPos = lerp(-120, 120, clamp((t - 0.5) / 1.2));
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, -82);
      ctx.lineTo(54, -52);
      ctx.lineTo(44, 6);
      ctx.lineTo(0, 32);
      ctx.lineTo(-44, 6);
      ctx.lineTo(-54, -52);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.translate(sweepPos, -25);
      ctx.rotate(0.42);
      ctx.fillRect(-14, -90, 28, 180);
      ctx.restore();

      // Studio / Platform wordmark
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 32px Cairo, Tajawal, sans-serif';
      ctx.fillText('منصة صراع للألعاب', 0, 82);

      ctx.fillStyle = '#93c5fd';
      ctx.font = '600 15px Tajawal, Cairo, sans-serif';
      ctx.fillText('تُقدّم تجربة البقاء القطبية', 0, 110);

      // Subtle glowing divider bar
      const barW = 140 * easeOutCubic(t / 1.1);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-barW / 2, 124, barW, 2.5);

      ctx.restore();
    };

    const drawArcticWorld = (t: number, expandProgress: number) => {
      const horizonY = height * 0.48;

      // Sky gradient (dark polar night with subtle cyan dawn)
      const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
      sky.addColorStop(0, '#040a16');
      sky.addColorStop(0.55, '#0c233f');
      sky.addColorStop(1, '#254f73');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, horizonY + 4);

      // Animated Aurora Borealis ribbons
      ctx.save();
      for (let r = 0; r < 2; r++) {
        ctx.beginPath();
        const baseY = horizonY * (0.34 + r * 0.17);
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= width; x += 36) {
          const wave = Math.sin(x * 0.004 + t * (0.7 + r * 0.3) + r * 2.1) * 26;
          ctx.lineTo(x, baseY + wave);
        }
        ctx.lineTo(width, baseY - 58);
        ctx.lineTo(0, baseY - 58);
        ctx.closePath();
        const au = ctx.createLinearGradient(0, baseY - 58, 0, baseY + 28);
        au.addColorStop(0, 'rgba(52,211,153,0)');
        au.addColorStop(0.5, r === 0 ? 'rgba(45,212,191,0.22)' : 'rgba(96,165,250,0.18)');
        au.addColorStop(1, 'rgba(16,185,129,0)');
        ctx.fillStyle = au;
        ctx.fill();
      }
      ctx.restore();

      // Distant jagged glacial mountain range
      ctx.fillStyle = '#183450';
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      const peaks = [
        [0, 0],
        [0.08, -0.14],
        [0.16, -0.05],
        [0.25, -0.21],
        [0.34, -0.07],
        [0.44, -0.17],
        [0.54, -0.06],
        [0.63, -0.23],
        [0.74, -0.09],
        [0.83, -0.19],
        [0.92, -0.06],
        [1, -0.13],
        [1, 0],
      ];
      for (const [px, py] of peaks) {
        ctx.lineTo(px * width, horizonY + py * height);
      }
      ctx.closePath();
      ctx.fill();

      // Crisp sunlit snow facets on mountain ridges
      ctx.fillStyle = 'rgba(203,230,252,0.34)';
      for (let i = 1; i < peaks.length - 1; i += 2) {
        const [px, py] = peaks[i];
        const [nx, ny] = peaks[i + 1];
        ctx.beginPath();
        ctx.moveTo(px * width, horizonY + py * height);
        ctx.lineTo(nx * width, horizonY + ny * height);
        ctx.lineTo((px + 0.025) * width, horizonY);
        ctx.closePath();
        ctx.fill();
      }

      // Snow plain ground with cool depth gradient
      const ground = ctx.createLinearGradient(0, horizonY, 0, height);
      ground.addColorStop(0, '#7aa4c4');
      ground.addColorStop(0.28, '#9ec3de');
      ground.addColorStop(0.68, '#b9d6eb');
      ground.addColorStop(1, '#6f96b6');
      ctx.fillStyle = ground;
      ctx.fillRect(0, horizonY, width, height - horizonY);

      // Subtle ice cracks & snow drifts on ground
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const dy = horizonY + height * (0.08 + i * 0.09);
        ctx.beginPath();
        ctx.moveTo(width * (0.04 + (i % 2) * 0.08), dy);
        ctx.quadraticCurveTo(width * 0.5, dy + (i % 2 === 0 ? 12 : -10), width * 0.94, dy + 4);
        ctx.stroke();
      }

      // Distant snow-covered pine silhouettes flanking left & right
      const drawPine = (x: number, y: number, sc: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(sc, sc);
        ctx.fillStyle = '#122c3e';
        ctx.beginPath();
        ctx.moveTo(0, -90);
        ctx.lineTo(28, -32);
        ctx.lineTo(-28, -32);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -64);
        ctx.lineTo(36, 0);
        ctx.lineTo(-36, 0);
        ctx.closePath();
        ctx.fill();
        // Snow cap
        ctx.fillStyle = '#dbeafe';
        ctx.beginPath();
        ctx.moveTo(0, -90);
        ctx.lineTo(14, -60);
        ctx.lineTo(0, -64);
        ctx.lineTo(-14, -60);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      if (expandProgress > 0.08) {
        const treeAlpha = clamp((expandProgress - 0.08) * 1.4);
        ctx.save();
        ctx.globalAlpha = treeAlpha;
        drawPine(width * 0.08, horizonY + height * 0.04, 0.85);
        drawPine(width * 0.14, horizonY + height * 0.09, 1.05);
        drawPine(width * 0.92, horizonY + height * 0.04, 0.9);
        drawPine(width * 0.86, horizonY + height * 0.1, 1.12);
        ctx.restore();
      }
    };

    const drawRunningBear = (bx: number, by: number, scale: number, runPhase: number) => {
      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(scale, scale);

      const bob = Math.abs(Math.sin(runPhase)) * 6;
      const stride = Math.sin(runPhase) * 11;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(15,35,60,0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 28, 34, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Kicked-up snow puff behind paws
      ctx.fillStyle = 'rgba(241,245,249,0.68)';
      for (let i = 0; i < 3; i++) {
        const px = -14 + i * 14 + Math.cos(runPhase + i) * 5;
        const py = 24 - Math.abs(Math.sin(runPhase + i)) * 9;
        ctx.beginPath();
        ctx.arc(px, py, 5.5 + (i % 2) * 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Back running legs
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      addRoundRect(ctx, -22, 6 - bob + stride * 0.4, 13, 24, 6);
      addRoundRect(ctx, 9, 6 - bob - stride * 0.4, 13, 24, 6);
      ctx.fill();

      // Massive muscular white/blue-shaded polar bear torso charging forward
      const bodyGrad = ctx.createRadialGradient(-4, -12 - bob, 4, 0, -4 - bob, 36);
      bodyGrad.addColorStop(0, '#f8fafc');
      bodyGrad.addColorStop(0.65, '#dbe7f3');
      bodyGrad.addColorStop(1, '#94acc4');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, -4 - bob, 31, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Front charging paws
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      addRoundRect(ctx, -18, 8 - bob - stride * 0.55, 13, 22, 6);
      addRoundRect(ctx, 5, 8 - bob + stride * 0.55, 13, 22, 6);
      ctx.fill();

      // Bear head facing viewer slightly lowered (charging stance)
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(0, -14 - bob, 16, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rounded ears
      ctx.beginPath();
      ctx.arc(-11, -24 - bob, 5, 0, Math.PI * 2);
      ctx.arc(11, -24 - bob, 5, 0, Math.PI * 2);
      ctx.fill();

      // Snout & dark nose
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(0, -10 - bob, 8.5, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(0, -11 - bob, 3.6, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fierce glowing amber/red eyes
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(-6, -16 - bob, 2.2, 0, Math.PI * 2);
      ctx.arc(6, -16 - bob, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(-6, -16 - bob, 1.0, 0, Math.PI * 2);
      ctx.arc(6, -16 - bob, 1.0, 0, Math.PI * 2);
      ctx.fill();

      // Open roaring mouth as bear gets closer
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(0, -5 - bob, 5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawSurvivor = (
      cx: number,
      cy: number,
      t: number,
      sc: number
    ) => {
      // Timeline inside acts 2-5:
      // 2.8–5.0: Sleeping curled -> pushing up to sitting
      // 5.0–7.4: Sitting looking right (+1) then left (-1)
      // 7.4–10.2: Uneasy watching bears approach
      // 10.2–11.8: Jumps up startled in panic!
      const wakeP = easeInOutCubic((t - 3.6) / 1.4);
      const lookRightP = easeInOutCubic((t - 5.2) / 0.65);
      const lookLeftP = easeInOutCubic((t - 6.1) / 0.75);
      const lookCenterP = easeInOutCubic((t - 7.1) / 0.55);
      const jumpP = easeOutCubic((t - 10.15) / 0.42);
      const panicTremble = t > 10.15 ? Math.sin(t * 58) * 3.5 * clamp((t - 10.15) / 0.12) : 0;

      let headTurn = 0; // -1 left, +1 right
      if (t >= 5.2 && t < 6.1) headTurn = lookRightP;
      else if (t >= 6.1 && t < 7.1) headTurn = lerp(1, -1, lookLeftP);
      else if (t >= 7.1) headTurn = lerp(-1, 0, lookCenterP);

      const torsoAngle = lerp(-1.12, 0, wakeP); // Lying flat -> upright
      const jumpY = t > 10.15 ? -Math.sin(clamp((t - 10.15) / 0.42) * Math.PI) * 34 - jumpP * 20 : 0;
      const breath = Math.sin(t * (t > 9.0 ? 8 : 2.6)) * 1.8;

      ctx.save();
      ctx.translate(cx + panicTremble, cy);
      ctx.scale(sc, sc);

      // Soft snowy bed underneath survivor
      ctx.fillStyle = 'rgba(226,240,252,0.52)';
      ctx.beginPath();
      ctx.ellipse(0, 34, 62, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Contact shadow
      ctx.fillStyle = 'rgba(8,22,40,0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 34, lerp(48, 30, wakeP), 11, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(0, jumpY);

      // Legs / boots (lying bent when asleep, standing firmly when jumped up)
      ctx.fillStyle = '#1e293b';
      if (jumpP > 0.05) {
        const legSpread = lerp(4, 15, jumpP);
        ctx.beginPath();
        addRoundRect(ctx, -legSpread - 10, 6, 12, 30, 5);
        addRoundRect(ctx, legSpread - 2, 6, 12, 30, 5);
        ctx.fill();
        // Fur-trimmed winter boots
        ctx.fillStyle = '#472d1b';
        ctx.beginPath();
        addRoundRect(ctx, -legSpread - 12, 28, 16, 10, 4);
        addRoundRect(ctx, legSpread - 4, 28, 16, 10, 4);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(-18 * (1 - wakeP) - 10, 26, 22, 9, -0.15, 0, Math.PI * 2);
        ctx.fill();
      }

      // Upper body / heavy arctic parka
      ctx.save();
      ctx.translate(lerp(-18, 0, wakeP), lerp(16, 6, wakeP));
      ctx.rotate(torsoAngle);

      // Parka torso
      const parkaGrad = ctx.createLinearGradient(-20, -34, 22, 14);
      parkaGrad.addColorStop(0, '#c2410c');
      parkaGrad.addColorStop(0.55, '#9a3412');
      parkaGrad.addColorStop(1, '#5b210e');
      ctx.fillStyle = parkaGrad;
      ctx.beginPath();
      addRoundRect(ctx, -21, -30 + breath * 0.5, 42, 42, 14);
      ctx.fill();

      // Fur trim collar
      ctx.fillStyle = '#e7e0d2';
      ctx.beginPath();
      ctx.ellipse(0, -29 + breath * 0.4, 22, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Winter scarf flowing in wind
      const windWave = Math.sin(t * 7) * 6;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(6, -26);
      ctx.quadraticCurveTo(28, -22 + windWave, 36, -10 + windWave);
      ctx.lineTo(28, -4 + windWave);
      ctx.quadraticCurveTo(18, -14 + windWave, 4, -20);
      ctx.closePath();
      ctx.fill();

      // Arms (resting when asleep -> waving high in panic when startled!)
      ctx.fillStyle = '#9a3412';
      if (jumpP > 0.05) {
        const armAng = lerp(0.4, 1.45, jumpP);
        // Left arm thrown up
        ctx.save();
        ctx.translate(-18, -22);
        ctx.rotate(-armAng);
        ctx.beginPath();
        addRoundRect(ctx, -24, -6, 28, 12, 6);
        ctx.fill();
        ctx.fillStyle = '#3b2416';
        ctx.beginPath();
        ctx.arc(-26, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        // Right arm thrown up
        ctx.save();
        ctx.translate(18, -22);
        ctx.rotate(armAng);
        ctx.fillStyle = '#9a3412';
        ctx.beginPath();
        addRoundRect(ctx, -4, -6, 28, 12, 6);
        ctx.fill();
        ctx.fillStyle = '#3b2416';
        ctx.beginPath();
        ctx.arc(26, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        addRoundRect(ctx, -27, -20, 12, 26, 6);
        addRoundRect(ctx, 15, -20, 12, 26, 6);
        ctx.fill();
      }

      // Head & winter hood turning right/left!
      ctx.save();
      ctx.translate(headTurn * 4, -46 + breath * 0.6);

      // Hood outer
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fill();
      // Hood fur ring
      ctx.strokeStyle = '#f1eadc';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(headTurn * 2.5, 1, 15.5, 0, Math.PI * 2);
      ctx.stroke();

      // Face
      ctx.fillStyle = '#ecc8ad';
      ctx.beginPath();
      ctx.arc(headTurn * 3, 2, 12.5, 0, Math.PI * 2);
      ctx.fill();

      // Beard/stubble on jaw
      ctx.fillStyle = '#5c4033';
      ctx.beginPath();
      ctx.arc(headTurn * 3, 5, 11.2, 0.25, Math.PI - 0.25);
      ctx.fill();

      // Eyes: closed asleep -> wide awake turning -> HUGE startled eyes!
      const eyesOpen = clamp((t - 3.9) / 0.45);
      const ex = headTurn * 5.2;
      if (eyesOpen < 0.2) {
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ex - 7, 0);
        ctx.lineTo(ex - 2, 0);
        ctx.moveTo(ex + 2, 0);
        ctx.lineTo(ex + 7, 0);
        ctx.stroke();
      } else {
        const er = t > 10.1 ? 3.8 : 2.3;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 4.5, -1, er, 0, Math.PI * 2);
        ctx.arc(ex + 4.5, -1, er, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        const pr = t > 10.1 ? 1.4 : 1.3;
        ctx.beginPath();
        ctx.arc(ex - 4.5 + headTurn * 1.1, -1, pr, 0, Math.PI * 2);
        ctx.arc(ex + 4.5 + headTurn * 1.1, -1, pr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Open shocked mouth when startled
      if (t > 10.15) {
        ctx.fillStyle = '#450a0a';
        ctx.beginPath();
        ctx.ellipse(headTurn * 3, 7, 4.2, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cold breath vapor puff when waking or breathing hard
      if (t > 4.2 && t < 11.4) {
        const puffPhase = (t * 0.9) % 1;
        ctx.fillStyle = `rgba(241,245,249,${(1 - puffPhase) * 0.55})`;
        ctx.beginPath();
        ctx.arc(
          headTurn * 12 + 12 + puffPhase * 18,
          6 - puffPhase * 10,
          4 + puffPhase * 7,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // Radiating shock lines ("!") on startle jump!
      if (t > 10.15) {
        const burst = easeOutCubic((t - 10.15) / 0.35);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        for (let i = 0; i < 6; i++) {
          const ang = -Math.PI * 0.9 + (i / 5) * Math.PI * 0.8;
          const r1 = 26 + burst * 10;
          const r2 = 38 + burst * 16;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
          ctx.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2);
          ctx.stroke();
        }
      }

      ctx.restore(); // head
      ctx.restore(); // torso

      // Floating subtle "Z" while asleep before waking
      if (t >= 3.0 && t < 4.1) {
        const zP = (t - 3.0) / 1.1;
        ctx.fillStyle = `rgba(186,230,253,${(1 - zP) * 0.8})`;
        ctx.font = '700 18px Cairo, sans-serif';
        ctx.fillText('Z', -12 + zP * 20, -40 - zP * 28);
        ctx.font = '700 13px Cairo, sans-serif';
        ctx.fillText('z', -2 + zP * 14, -28 - zP * 18);
      }

      ctx.restore();
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = (now - startTime) / 1000;

      // Update falling snow positions
      for (let i = 0; i < snow.length; i++) {
        snow[i].y += snow[i].vy * dt * (t > 7.4 ? 1.8 : 0.7);
        snow[i].x += snow[i].vx * dt * (t > 7.4 ? 1.5 : 0.5);
        if (snow[i].y > 1.02) {
          snow[i].y = -0.02;
          snow[i].x = (snow[i].x + 1.37) % 1;
        }
        if (snow[i].x < -0.02) snow[i].x = 1.02;
      }

      // Trigger procedural sound cues at exact story beats
      if (!cueLogo && t > 0.15) {
        cueLogo = true;
        audio.playIntroLogoChime();
      }
      if (!cueBeat1 && t > 5.3) {
        cueBeat1 = true;
        audio.playIntroHeartbeat();
      }
      if (!cueBeat2 && t > 7.4) {
        cueBeat2 = true;
        audio.playIntroHeartbeat();
      }
      if (!cueRoar && t > 8.1) {
        cueRoar = true;
        audio.playIntroBearRoar();
      }
      if (!cueStartle && t > 10.15) {
        cueStartle = true;
        audio.playIntroStartle();
      }

      if (t < 2.8) {
        setSubIfChanged('');
        drawLogoSplash(t);
      } else {
        // Spotlight iris center near survivor
        const cx = width * 0.5;
        const cy = height * 0.58;
        const maxR = Math.hypot(width, height) * 0.78;

        // Radius curve:
        // 2.8–3.3: pure black
        // 3.3–5.0: small awakening circle opens (0 -> 130px)
        // 5.0–7.4: gently pulses while looking around (~130–160px)
        // 7.4–9.6: DRAMATICALLY EXPANDS to reveal arctic ice & charging bears!
        const minSide = Math.min(width, height);
        const smallR = clamp(minSide * 0.24, 110, 175);
        let radius = 0;
        let expandP = 0;
        if (t >= 3.2 && t < 5.0) {
          radius = smallR * easeOutCubic((t - 3.2) / 1.5);
        } else if (t >= 5.0 && t < 7.4) {
          radius = smallR + Math.sin(t * 2.2) * 8;
        } else if (t >= 7.4) {
          expandP = easeInOutCubic((t - 7.4) / 2.1);
          radius = lerp(smallR, maxR, expandP);
        }

        // Camera tremble intensifies as charging bears close in
        let shakeX = 0;
        let shakeY = 0;
        if (t > 8.2) {
          const intensity = clamp((t - 8.2) / 2.2) * (t > 10.15 ? 9 : 4.5);
          shakeX = Math.sin(t * 48) * intensity;
          shakeY = Math.cos(t * 53) * intensity * 0.7;
        }

        // Clear pure darkness
        ctx.fillStyle = '#02050a';
        ctx.fillRect(0, 0, width, height);

        if (radius > 2) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.clip();

          ctx.translate(shakeX, shakeY);
          drawArcticWorld(t, expandP);

          // Charging polar bears gallop closer during 7.6–11.8s
          if (t >= 7.5) {
            const bearP = easeInOutCubic((t - 7.5) / 3.2);
            const sortedBears = [...bears].sort((a, b) => a.startY - b.startY);
            for (const b of sortedBears) {
              const bx = cx + width * lerp(b.startX, b.endX, bearP);
              const by = height * 0.5 + height * lerp(b.startY, b.endY, bearP);
              const bScale = b.scaleBase * lerp(0.28, 1.48, bearP) * clamp(minSide / 720, 0.72, 1.2);
              drawRunningBear(bx, by, bScale, t * 11 + b.phase);
            }
          }

          // Survivor in the center foreground
          const survScale = clamp(minSide / 620, 0.85, 1.38);
          drawSurvivor(cx, cy + 12, t, survScale);

          // Swirling snow overlay inside spotlight
          ctx.fillStyle = '#f8fafc';
          for (let i = 0; i < snow.length; i++) {
            const f = snow[i];
            ctx.globalAlpha = f.a * (t > 7.4 ? 0.78 : 0.45);
            ctx.beginPath();
            ctx.arc(f.x * width, f.y * height, f.r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          ctx.restore();

          // Soft dark feathered vignette around the iris edge
          const rim = ctx.createRadialGradient(
            cx,
            cy,
            Math.max(1, radius * 0.62),
            cx,
            cy,
            radius + 4
          );
          rim.addColorStop(0, 'rgba(2,5,10,0)');
          rim.addColorStop(0.84, 'rgba(2,5,10,0.52)');
          rim.addColorStop(1, 'rgba(2,5,10,1)');
          ctx.fillStyle = rim;
          ctx.beginPath();
          ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Dramatic flash & dark fade-out at the very end into the game!
        if (t > 10.15 && t < 10.55) {
          const flash = (1 - (t - 10.15) / 0.4) * 0.42;
          ctx.fillStyle = `rgba(255,244,214,${flash})`;
          ctx.fillRect(0, 0, width, height);
        }

        if (t > 11.1) {
          const outA = clamp((t - 11.1) / 0.7);
          ctx.fillStyle = `rgba(13,25,41,${outA})`;
          ctx.fillRect(0, 0, width, height);
        }

        // Arabic cinematic subtitles aligned to story beats
        if (t < 4.9) {
          setSubIfChanged('');
        } else if (t >= 5.0 && t < 7.3) {
          setSubIfChanged('أين أنا...؟ الجو شديد البرودة!', '#e0f2fe');
        } else if (t >= 7.5 && t < 10.1) {
          setSubIfChanged('خطر! دببة قطبية تندفع نحوك من بعيد!', '#fde68a');
        } else if (t >= 10.1 && t < 11.4) {
          setSubIfChanged('استيقظ وواجه صراع الحياة!', '#fca5a5');
        } else {
          setSubIfChanged('');
        }
      }

      if (t >= TOTAL_DURATION) {
        finishIntro();
        return;
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleToggleMute = () => {
    audio.unlock();
    const next = audio.toggleMute();
    mutedRef.current = next;
    setMuted(next);
  };

  return (
    <div
      dir="rtl"
      onClick={() => {
        audio.unlock();
      }}
      style={{
        position: 'fixed',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: 60,
        backgroundColor: '#02050a',
        opacity: fadeOut ? 0 : 1,
        transition: 'opacity 320ms ease',
        overflow: 'hidden',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
        }}
      />

      {/* Subtitle */}
      {subtitle && (
        <div
          style={{
            position: 'fixed',
            bottom: '54px',
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '10px 22px',
            borderRadius: '14px',
            backgroundColor: 'rgba(6, 14, 26, 0.82)',
            border: '1px solid rgba(255, 255, 255, 0.18)',
            color: subtitleColor,
            fontFamily: 'Cairo, Tajawal, sans-serif',
            fontWeight: 800,
            fontSize: 'clamp(15px, 2.5vw, 22px)',
            whiteSpace: 'nowrap',
            maxWidth: '92vw',
            textAlign: 'center',
            pointerEvents: 'none',
            boxShadow: '0 8px 28px rgba(0,0,0,0.55)',
          }}
        >
          {subtitle}
        </div>
      )}

      {/* Top Controls: Mute + Skip */}
      <div
        style={{
          position: 'fixed',
          top: '18px',
          left: '18px',
          right: '18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          pointerEvents: 'none',
        }}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleToggleMute();
          }}
          aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
          style={{
            pointerEvents: 'auto',
            minWidth: '42px',
            minHeight: '42px',
            borderRadius: '12px',
            border: '1px solid rgba(255,255,255,0.22)',
            backgroundColor: 'rgba(10, 22, 36, 0.72)',
            color: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            audio.unlock();
            finishIntro();
          }}
          style={{
            pointerEvents: 'auto',
            minHeight: '40px',
            padding: '0 18px',
            borderRadius: '12px',
            border: '1px solid rgba(251, 191, 36, 0.55)',
            backgroundColor: 'rgba(10, 22, 36, 0.78)',
            color: '#fde68a',
            fontFamily: 'Cairo, Tajawal, sans-serif',
            fontWeight: 700,
            fontSize: '14px',
          }}
        >
          تخطي المقدمة
        </button>
      </div>
    </div>
  );
}
