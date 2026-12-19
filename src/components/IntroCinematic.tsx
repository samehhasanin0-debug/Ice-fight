import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { audio } from '../game/audio';
import { INTRO_SCRIPT } from '../game/i18n';
import { speakText, stopTTS, warmUpTTS } from '../game/tts';
import type { Language } from '../game/types';

interface IntroCinematicProps {
  language: Language;
  onComplete: () => void;
}

const TOTAL_DURATION = 24.8;

function clamp(v: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t: number): number {
  const c = clamp(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInCubic(t: number): number {
  const c = clamp(t);
  return c * c * c;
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

interface NarrationCue {
  id: string;
  text: string;
  pitch: number;
  rate: number;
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
 * Unhurried ~24.8s 2D Canvas cinematic intro with speech-synced pacing:
 * - 0.0–5.2s : Studio/platform logo splash + full spoken intro line
 * - 5.2–9.2s : Darkness -> small spotlight slowly opens on sleeping man waking up
 * - 9.2–13.8s: Man slowly looks right then left in suspense + full spoken line
 * - 13.8–15.6s: Spotlight expands revealing arctic ice, aurora, mountains & distant polar bears appearing + danger line
 * - 15.6–24.8s: Immediate startled jump -> man sprints straight toward the screen as soon as he spots the bears chasing behind -> seamless game reveal
 */
export function IntroCinematic({ language, onComplete }: IntroCinematicProps) {
  const script = INTRO_SCRIPT[language];
  const CUES = script.cues;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const completedRef = useRef(false);
  const mutedRef = useRef(audio.isMuted());
  const startTimeRef = useRef<number>(performance.now());
  const speakingRef = useRef<boolean>(false);
  const lastSpokenIdRef = useRef<string>('');
  const [muted, setMuted] = useState(() => audio.isMuted());
  const [audioHint, setAudioHint] = useState(false);
  const [missingVoiceHint, setMissingVoiceHint] = useState(false);
  const [subtitle, setSubtitle] = useState('');
  const [subtitleColor, setSubtitleColor] = useState('#e0f2fe');
  const [fadeOut, setFadeOut] = useState(false);

  const speakCue = (cue: NarrationCue, force = false) => {
    if (mutedRef.current) return;
    if (!force && lastSpokenIdRef.current === cue.id) return;
    // Never chop off an active sentence unless forced (urgent beats or tap replay)
    if (!force && speakingRef.current) return;
    if (force) stopTTS();
    speakingRef.current = true;
    lastSpokenIdRef.current = cue.id;
    speakText({
      id: cue.id,
      text: cue.text,
      language,
      pitch: cue.pitch,
      rate: cue.rate,
      onStart: () => {
        speakingRef.current = true;
      },
      onEnd: () => {
        speakingRef.current = false;
      },
      onMissingVoice: () => {
        speakingRef.current = false;
        setMissingVoiceHint(true);
      },
    });
  };

  const unlockNarrationAndMusic = (replayCurrentBeat = false) => {
    audio.unlock();
    audio.startIntroScore();
    warmUpTTS();
    setAudioHint(false);
    if (replayCurrentBeat && !mutedRef.current) {
      const t = (performance.now() - startTimeRef.current) / 1000;
      if (t < 5.0) speakCue(CUES.logo, true);
      else if (t >= 9.2 && t < 13.8) speakCue(CUES.wake, true);
      else if (t >= 14.0 && t < 19.2) speakCue(CUES.danger, true);
      else if (t >= 19.2) speakCue(CUES.flee, true);
    }
  };

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    audio.stopIntroScore();
    stopTTS();
    setFadeOut(true);
    window.setTimeout(() => {
      onComplete();
    }, 340);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      finishIntro();
      return;
    }

    warmUpTTS();
    audio.startIntroScore();
    const checkRunning = () => {
      try {
        const ctxState = (audio as unknown as { ctx?: AudioContext }).ctx?.state;
        if (ctxState && ctxState !== 'running') setAudioHint(true);
        else setAudioHint(false);
      } catch {
        // Ignore
      }
    };
    window.setTimeout(checkRunning, 220);

    let width = 1280;
    let height = 720;
    let orientTimer: number | null = null;

    const resize = () => {
      const vv = window.visualViewport;
      width = Math.max(1, Math.round(vv?.width || window.innerWidth || 1280));
      height = Math.max(1, Math.round(vv?.height || window.innerHeight || 720));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const handleOrientation = () => {
      resize();
      if (orientTimer !== null) window.clearTimeout(orientTimer);
      orientTimer = window.setTimeout(() => {
        orientTimer = null;
        resize();
      }, 180);
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', handleOrientation);
    window.visualViewport?.addEventListener('resize', resize);

    const snow: SnowFlake[] = Array.from({ length: 120 }, (_, i) => ({
      x: ((i * 197) % 1000) / 1000,
      y: ((i * 353) % 1000) / 1000,
      r: 1.1 + (i % 4) * 0.75,
      vy: 0.08 + (i % 5) * 0.032,
      vx: -0.04 - (i % 3) * 0.018,
      a: 0.28 + (i % 5) * 0.13,
    }));

    const bears: BearState[] = [
      { startX: -0.38, endX: -0.19, startY: -0.05, endY: 0.1, phase: 0.0, scaleBase: 0.96 },
      { startX: 0.39, endX: 0.2, startY: -0.06, endY: 0.09, phase: 1.9, scaleBase: 1.02 },
      { startX: -0.05, endX: 0.02, startY: -0.09, endY: 0.07, phase: 3.4, scaleBase: 0.9 },
    ];

    startTimeRef.current = performance.now();
    let lastTime = startTimeRef.current;
    let rafId = 0;

    let cueLogoSfx = false;
    let cueRoar = false;
    let cueStartleSfx = false;
    let cuePhase = '';
    let activeSub = '';
    const queuedCues = new Set<string>();

    const triggerCueOnce = (cue: NarrationCue, force = false) => {
      if (queuedCues.has(cue.id)) return;
      queuedCues.add(cue.id);
      speakCue(cue, force);
    };

    const setSubIfChanged = (text: string, color = '#e0f2fe') => {
      if (activeSub !== text) {
        activeSub = text;
        setSubtitle(text);
        setSubtitleColor(color);
      }
    };

    const setMusicPhase = (p: 'logo' | 'mystery' | 'tension' | 'chase' | 'impact') => {
      if (cuePhase !== p) {
        cuePhase = p;
        audio.setIntroScorePhase(p);
      }
    };

    const drawLogoSplash = (t: number) => {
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

      ctx.fillStyle = '#dbeafe';
      for (let i = 0; i < 50; i++) {
        const f = snow[i];
        ctx.globalAlpha = f.a * 0.35;
        ctx.beginPath();
        ctx.arc(f.x * width, f.y * height, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const fadeIn = easeOutCubic(t / 1.0);
      const fadeOutLogo = t > 4.2 ? 1 - easeInOutCubic((t - 4.2) / 1.0) : 1;
      const alpha = fadeIn * fadeOutLogo;
      const baseScale = clamp(Math.min(width, height) / 560, 0.72, 1.15);
      const scale = baseScale * lerp(0.84, 1.0, easeOutCubic(t / 1.4));

      ctx.save();
      ctx.translate(width * 0.5, height * 0.46);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;

      const aura = ctx.createRadialGradient(0, -18, 6, 0, -18, 128);
      aura.addColorStop(0, 'rgba(56,189,248,0.4)');
      aura.addColorStop(0.55, 'rgba(245,158,11,0.14)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -18, 128, 0, Math.PI * 2);
      ctx.fill();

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

      const sweepPos = lerp(-120, 120, clamp((t - 0.9) / 1.8));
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

      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 32px Cairo, Tajawal, sans-serif';
      ctx.fillText(script.platformTitle, 0, 82);

      ctx.fillStyle = '#93c5fd';
      ctx.font = '600 15px Tajawal, Cairo, sans-serif';
      ctx.fillText(script.platformSub, 0, 110);

      const barW = 150 * easeOutCubic(t / 1.8);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-barW / 2, 124, barW, 2.5);

      ctx.restore();
    };

    const drawArcticWorld = (t: number, expandProgress: number) => {
      const horizonY = height * 0.46;

      const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
      sky.addColorStop(0, '#040a16');
      sky.addColorStop(0.55, '#0c233f');
      sky.addColorStop(1, '#254f73');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, horizonY + 4);

      ctx.save();
      for (let r = 0; r < 2; r++) {
        ctx.beginPath();
        const baseY = horizonY * (0.34 + r * 0.17);
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= width; x += 36) {
          const wave = Math.sin(x * 0.004 + t * (0.65 + r * 0.25) + r * 2.1) * 26;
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

      const ground = ctx.createLinearGradient(0, horizonY, 0, height);
      ground.addColorStop(0, '#7aa4c4');
      ground.addColorStop(0.28, '#9ec3de');
      ground.addColorStop(0.68, '#b9d6eb');
      ground.addColorStop(1, '#6f96b6');
      ctx.fillStyle = ground;
      ctx.fillRect(0, horizonY, width, height - horizonY);

      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const dy = horizonY + height * (0.08 + i * 0.09);
        ctx.beginPath();
        ctx.moveTo(width * (0.04 + (i % 2) * 0.08), dy);
        ctx.quadraticCurveTo(width * 0.5, dy + (i % 2 === 0 ? 12 : -10), width * 0.94, dy + 4);
        ctx.stroke();
      }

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
      if (expandProgress > 0.06) {
        const treeAlpha = clamp((expandProgress - 0.06) * 1.4);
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

      ctx.fillStyle = 'rgba(15,35,60,0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 28, 34, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(241,245,249,0.68)';
      for (let i = 0; i < 3; i++) {
        const px = -14 + i * 14 + Math.cos(runPhase + i) * 5;
        const py = 24 - Math.abs(Math.sin(runPhase + i)) * 9;
        ctx.beginPath();
        ctx.arc(px, py, 5.5 + (i % 2) * 3, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      addRoundRect(ctx, -22, 6 - bob + stride * 0.4, 13, 24, 6);
      addRoundRect(ctx, 9, 6 - bob - stride * 0.4, 13, 24, 6);
      ctx.fill();

      const bodyGrad = ctx.createRadialGradient(-4, -12 - bob, 4, 0, -4 - bob, 36);
      bodyGrad.addColorStop(0, '#f8fafc');
      bodyGrad.addColorStop(0.65, '#dbe7f3');
      bodyGrad.addColorStop(1, '#94acc4');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, -4 - bob, 31, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      addRoundRect(ctx, -18, 8 - bob - stride * 0.55, 13, 22, 6);
      addRoundRect(ctx, 5, 8 - bob + stride * 0.55, 13, 22, 6);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(0, -14 - bob, 16, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(-11, -24 - bob, 5, 0, Math.PI * 2);
      ctx.arc(11, -24 - bob, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(0, -10 - bob, 8.5, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(0, -11 - bob, 3.6, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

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

      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(0, -5 - bob, 5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawSurvivor = (cx: number, cy: number, t: number, baseScale: number) => {
      // Unhurried cinematic beat timeline:
      // 5.2–9.0  : Sleeping curled -> slowly pushes up to sitting upright
      // 9.0–13.8 : Looks right (holds), then slowly looks left (holds), then center
      // 13.8–15.6: Spots distant polar bears emerging on the horizon
      // 15.6–16.25: Immediately jumps startled in panic ("!")
      // 16.25–24.8: FRANTIC SPRINT STRAIGHT TOWARD THE SCREEN as bears chase far behind!
      const wakeP = easeInOutCubic((t - 6.4) / 2.3);
      const lookRightP = easeInOutCubic((t - 9.2) / 0.9);
      const lookLeftP = easeInOutCubic((t - 11.2) / 1.1);
      const lookCenterP = easeInOutCubic((t - 13.2) / 0.8);
      const jumpP = easeOutCubic((t - 15.6) / 0.55);
      const sprintP = easeInCubic((t - 16.25) / 7.8);
      const isSprinting = t >= 16.25;
      const runCycle = (t - 16.25) * 14.0;

      let headTurn = 0;
      if (t >= 9.2 && t < 11.2) headTurn = lookRightP;
      else if (t >= 11.2 && t < 13.2) headTurn = lerp(1, -1, lookLeftP);
      else if (t >= 13.2 && !isSprinting) headTurn = lerp(-1, 0, lookCenterP);
      else if (isSprinting) headTurn = Math.sin(runCycle * 0.5) * 0.25;

      // Rapidly approaches viewer camera as sprintP goes 0 -> 1!
      const approachScale = isSprinting ? lerp(1.0, 3.25, sprintP) : 1.0;
      const sc = baseScale * approachScale;
      const bobRun = isSprinting ? Math.abs(Math.sin(runCycle)) * 12 : 0;
      const swayX = isSprinting ? Math.sin(runCycle * 0.5) * 14 * (1 - sprintP * 0.35) : 0;
      const rushDropY = isSprinting ? sprintP * height * 0.22 : 0;

      const panicTremble =
        t > 15.6 && !isSprinting ? Math.sin(t * 58) * 3.5 * clamp((t - 15.6) / 0.14) : 0;

      const torsoAngle = isSprinting
        ? Math.sin(runCycle) * 0.08
        : lerp(-1.12, 0, wakeP);
      const jumpY =
        t > 15.6 && !isSprinting
          ? -Math.sin(clamp((t - 15.6) / 0.55) * Math.PI) * 38 - jumpP * 20
          : -bobRun;
      const breath = Math.sin(t * (t > 15.0 ? 8.5 : 2.3)) * 1.9;

      ctx.save();
      ctx.translate(cx + panicTremble + swayX, cy + rushDropY);
      ctx.scale(sc, sc);

      // Snow bed only stays behind when waking (not glued to him as he runs away!)
      if (!isSprinting) {
        ctx.fillStyle = 'rgba(226,240,252,0.52)';
        ctx.beginPath();
        ctx.ellipse(0, 34, 62, 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dynamic ground shadow underneath feet
      ctx.fillStyle = 'rgba(8,22,40,0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 35, isSprinting ? 26 - Math.abs(Math.sin(runCycle)) * 5 : lerp(48, 30, wakeP), 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Kicked-up snow sprays behind sprinting boots!
      if (isSprinting) {
        ctx.fillStyle = 'rgba(241,245,249,0.72)';
        for (let i = 0; i < 4; i++) {
          const sp = ((t * 5.2 + i * 0.25) % 1);
          const side = i % 2 === 0 ? -1 : 1;
          ctx.beginPath();
          ctx.arc(side * (14 + sp * 22), 26 - sp * 14, (1 - sp) * 11, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.translate(0, jumpY);

      // Legs & boots: curled -> standing startled -> high-energy running stride toward screen!
      if (isSprinting) {
        const leftLift = Math.max(0, Math.sin(runCycle)) * 14;
        const rightLift = Math.max(0, -Math.sin(runCycle)) * 14;
        const leftBootScale = 1 + Math.max(0, Math.sin(runCycle)) * 0.28;
        const rightBootScale = 1 + Math.max(0, -Math.sin(runCycle)) * 0.28;

        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        addRoundRect(ctx, -18, 6 - leftLift * 0.4, 13, 28 - leftLift * 0.5, 5);
        addRoundRect(ctx, 5, 6 - rightLift * 0.4, 13, 28 - rightLift * 0.5, 5);
        ctx.fill();

        // Foreshortened left boot coming straight toward viewer
        ctx.save();
        ctx.translate(-12, 30 - leftLift);
        ctx.scale(leftBootScale, leftBootScale);
        ctx.fillStyle = '#472d1b';
        ctx.beginPath();
        addRoundRect(ctx, -9, -6, 18, 12, 5);
        ctx.fill();
        ctx.fillStyle = '#1f130a';
        ctx.beginPath();
        addRoundRect(ctx, -8, 1, 16, 6, 3);
        ctx.fill();
        ctx.restore();

        // Foreshortened right boot coming straight toward viewer
        ctx.save();
        ctx.translate(12, 30 - rightLift);
        ctx.scale(rightBootScale, rightBootScale);
        ctx.fillStyle = '#472d1b';
        ctx.beginPath();
        addRoundRect(ctx, -9, -6, 18, 12, 5);
        ctx.fill();
        ctx.fillStyle = '#1f130a';
        ctx.beginPath();
        addRoundRect(ctx, -8, 1, 16, 6, 3);
        ctx.fill();
        ctx.restore();
      } else if (jumpP > 0.05) {
        const legSpread = lerp(4, 15, jumpP);
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        addRoundRect(ctx, -legSpread - 10, 6, 12, 30, 5);
        addRoundRect(ctx, legSpread - 2, 6, 12, 30, 5);
        ctx.fill();
        ctx.fillStyle = '#472d1b';
        ctx.beginPath();
        addRoundRect(ctx, -legSpread - 12, 28, 16, 10, 4);
        addRoundRect(ctx, legSpread - 4, 28, 16, 10, 4);
        ctx.fill();
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.ellipse(-18 * (1 - wakeP) - 10, 26, 22, 9, -0.15, 0, Math.PI * 2);
        ctx.fill();
      }

      // Upper torso
      ctx.save();
      ctx.translate(isSprinting ? 0 : lerp(-18, 0, wakeP), isSprinting ? 6 : lerp(16, 6, wakeP));
      ctx.rotate(torsoAngle);

      const parkaGrad = ctx.createLinearGradient(-20, -34, 22, 14);
      parkaGrad.addColorStop(0, '#c2410c');
      parkaGrad.addColorStop(0.55, '#9a3412');
      parkaGrad.addColorStop(1, '#5b210e');
      ctx.fillStyle = parkaGrad;
      ctx.beginPath();
      addRoundRect(ctx, -21, -30 + breath * 0.5, 42, 42, 14);
      ctx.fill();

      ctx.fillStyle = '#e7e0d2';
      ctx.beginPath();
      ctx.ellipse(0, -29 + breath * 0.4, 22, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Scarf whipping wildly while running toward the camera!
      const windWave = Math.sin(t * (isSprinting ? 18 : 6.5)) * (isSprinting ? 12 : 6);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(6, -26);
      ctx.quadraticCurveTo(30, -26 + windWave, isSprinting ? 46 : 36, -12 + windWave);
      ctx.lineTo(isSprinting ? 38 : 28, -5 + windWave);
      ctx.quadraticCurveTo(20, -16 + windWave, 4, -20);
      ctx.closePath();
      ctx.fill();

      // Arms pumping frantically during sprint toward camera!
      ctx.fillStyle = '#9a3412';
      if (isSprinting) {
        const lSwing = Math.sin(runCycle);
        const rSwing = -Math.sin(runCycle);
        // Left pumping arm + big gloved fist coming toward viewer when forward
        ctx.save();
        ctx.translate(-22, -16 + lSwing * 10);
        ctx.beginPath();
        addRoundRect(ctx, -8, -6, 14, 22, 6);
        ctx.fill();
        ctx.fillStyle = '#3b2416';
        ctx.beginPath();
        ctx.arc(-1, -8 + (lSwing > 0 ? -4 : 10), 6.5 + Math.max(0, lSwing) * 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        // Right pumping arm
        ctx.save();
        ctx.translate(22, -16 + rSwing * 10);
        ctx.fillStyle = '#9a3412';
        ctx.beginPath();
        addRoundRect(ctx, -6, -6, 14, 22, 6);
        ctx.fill();
        ctx.fillStyle = '#3b2416';
        ctx.beginPath();
        ctx.arc(1, -8 + (rSwing > 0 ? -4 : 10), 6.5 + Math.max(0, rSwing) * 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (jumpP > 0.05) {
        const armAng = lerp(0.4, 1.45, jumpP);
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

      // Head & hood
      ctx.save();
      ctx.translate(headTurn * 4, -46 + breath * 0.6);

      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f1eadc';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(headTurn * 2.5, 1, 15.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ecc8ad';
      ctx.beginPath();
      ctx.arc(headTurn * 3, 2, 12.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#5c4033';
      ctx.beginPath();
      ctx.arc(headTurn * 3, 5, 11.2, 0.25, Math.PI - 0.25);
      ctx.fill();

      const eyesOpen = clamp((t - 7.1) / 0.6);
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
        const er = t > 15.55 ? 4.0 : 2.3;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 4.5, -1, er, 0, Math.PI * 2);
        ctx.arc(ex + 4.5, -1, er, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        const pr = t > 15.55 ? 1.4 : 1.3;
        ctx.beginPath();
        ctx.arc(ex - 4.5 + headTurn * 1.1, -1, pr, 0, Math.PI * 2);
        ctx.arc(ex + 4.5 + headTurn * 1.1, -1, pr, 0, Math.PI * 2);
        ctx.fill();
      }

      if (t > 15.55) {
        ctx.fillStyle = '#450a0a';
        ctx.beginPath();
        ctx.ellipse(headTurn * 3, 7, 4.4, 5.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (t > 7.4 && t < 23.6) {
        const puffPhase = (t * (isSprinting ? 1.6 : 0.85)) % 1;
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

      if (t > 15.58 && t < 16.85) {
        const burst = easeOutCubic((t - 15.58) / 0.35);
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

      ctx.restore();
      ctx.restore();

      if (t >= 5.6 && t < 7.5) {
        const zP = (t - 5.6) / 1.9;
        ctx.fillStyle = `rgba(186,230,253,${(1 - zP) * 0.8})`;
        ctx.font = '700 18px Cairo, sans-serif';
        ctx.fillText('Z', -12 + zP * 20, -40 - zP * 28);
        ctx.font = '700 13px Cairo, sans-serif';
        ctx.fillText('z', -2 + zP * 14, -28 - zP * 18);
      }

      ctx.restore();
    };

    const drawSpeedLines = (intensity: number, t: number) => {
      if (intensity <= 0.02) return;
      ctx.save();
      ctx.strokeStyle = `rgba(226, 242, 255, ${intensity * 0.42})`;
      ctx.lineWidth = 2.2;
      const cx = width * 0.5;
      const cy = height * 0.5;
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + Math.sin(t * 2.5 + i) * 0.08;
        const rStart = Math.min(width, height) * (0.28 + ((i * 37 + t * 80) % 18) * 0.014);
        const rEnd = Math.hypot(width, height) * 0.62;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * rStart, cy + Math.sin(ang) * rStart);
        ctx.lineTo(cx + Math.cos(ang) * rEnd, cy + Math.sin(ang) * rEnd);
        ctx.stroke();
      }
      ctx.restore();
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = (now - startTimeRef.current) / 1000;

      for (let i = 0; i < snow.length; i++) {
        snow[i].y += snow[i].vy * dt * (t > 14.0 ? 1.85 : 0.7);
        snow[i].x += snow[i].vx * dt * (t > 14.0 ? 1.5 : 0.5);
        if (snow[i].y > 1.02) {
          snow[i].y = -0.02;
          snow[i].x = (snow[i].x + 1.37) % 1;
        }
        if (snow[i].x < -0.02) snow[i].x = 1.02;
      }

      // Music phases & speech-safe narration triggers (each gets 4.5–5.5 full seconds!)
      if (!cueLogoSfx && t > 0.25) {
        cueLogoSfx = true;
        audio.playIntroLogoChime();
        triggerCueOnce(CUES.logo);
      }

      if (t < 5.2) setMusicPhase('logo');
      else if (t < 9.2) setMusicPhase('mystery');
      else if (t < 13.8) setMusicPhase('tension');
      else if (t < 23.6) setMusicPhase('chase');
      else setMusicPhase('impact');

      if (t >= 9.3) triggerCueOnce(CUES.wake, false);
      if (t >= 14.05) {
        // Force urgent danger cue so slower TTS voices never skip it
        triggerCueOnce(CUES.danger, true);
        if (!cueRoar && t >= 14.85) {
          cueRoar = true;
          audio.playIntroBearRoar();
        }
      }
      if (t >= 15.6 && !cueStartleSfx) {
        cueStartleSfx = true;
        audio.playIntroStartle();
        audio.playPanicScream();
      }
      if (t >= 19.2) {
        // Force urgent flee cue so it always plays as he runs away
        triggerCueOnce(CUES.flee, true);
      }

      if (t < 5.2) {
        setSubIfChanged(CUES.logo.text, '#bae6fd');
        drawLogoSplash(t);
      } else {
        const cx = width * 0.5;
        const cy = height * 0.56;
        const maxR = Math.hypot(width, height) * 0.85;
        const minSide = Math.min(width, height);
        const smallR = clamp(minSide * 0.25, 102, 185);

        let radius = 0;
        let expandP = 0;
        if (t >= 5.5 && t < 8.4) {
          radius = smallR * easeOutCubic((t - 5.5) / 2.4);
        } else if (t >= 8.4 && t < 13.8) {
          radius = smallR + Math.sin(t * 1.9) * 9;
        } else if (t >= 13.8) {
          expandP = easeInOutCubic((t - 13.8) / 2.8);
          radius = lerp(smallR, maxR, expandP);
        }

        let shakeX = 0;
        let shakeY = 0;
        if (t > 15.0) {
          const rush = t > 16.25 ? 8.5 : 4.0;
          const intensity = clamp((t - 15.0) / 3.0) * rush;
          shakeX = Math.sin(t * 48) * intensity;
          shakeY = Math.cos(t * 53) * intensity * 0.72;
        }

        ctx.fillStyle = '#02050a';
        ctx.fillRect(0, 0, width, height);

        if (radius > 2) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.clip();

          ctx.translate(shakeX, shakeY);
          drawArcticWorld(t, expandP);

          if (t >= 14.3) {
            const bearP = easeInOutCubic((t - 14.3) / 10.0);
            const sortedBears = [...bears].sort((a, b) => a.startY - b.startY);
            for (const b of sortedBears) {
              const bx = cx + width * lerp(b.startX, b.endX, bearP);
              const by = height * 0.49 + height * lerp(b.startY, b.endY, bearP);
              const bScale = b.scaleBase * lerp(0.22, 1.55, bearP) * clamp(minSide / 720, 0.72, 1.25);
              drawRunningBear(bx, by, bScale, t * 11.5 + b.phase);
            }
          }

          // Survivor center -> jumps startled as soon as bears appear -> sprints straight toward viewer screen!
          const survScale = clamp(minSide / 620, 0.78, 1.32);
          drawSurvivor(cx, cy + 12, t, survScale);

          // Speed lines during sprint toward camera!
          if (t > 16.25) {
            drawSpeedLines(clamp((t - 16.25) / 2.2), t);
          }

          ctx.fillStyle = '#f8fafc';
          for (let i = 0; i < snow.length; i++) {
            const f = snow[i];
            ctx.globalAlpha = f.a * (t > 13.8 ? 0.8 : 0.45);
            ctx.beginPath();
            ctx.arc(f.x * width, f.y * height, f.r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          ctx.restore();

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

        if (t > 15.6 && t < 16.05) {
          const flash = (1 - (t - 15.6) / 0.45) * 0.42;
          ctx.fillStyle = `rgba(255,244,214,${flash})`;
          ctx.fillRect(0, 0, width, height);
        }

        if (t > 23.6) {
          const outA = clamp((t - 23.6) / 1.2);
          ctx.fillStyle = `rgba(13,25,41,${outA})`;
          ctx.fillRect(0, 0, width, height);
        }

        if (t < 9.1) {
          setSubIfChanged('');
        } else if (t >= 9.2 && t < 13.8) {
          setSubIfChanged(CUES.wake.text, '#e0f2fe');
        } else if (t >= 14.0 && t < 19.1) {
          setSubIfChanged(CUES.danger.text, '#fde68a');
        } else if (t >= 19.2 && t < 24.1) {
          setSubIfChanged(CUES.flee.text, '#fca5a5');
        } else {
          setSubIfChanged('');
        }
      }

      // Subtle cinematic progress bar along very bottom
      const progW = clamp(t / TOTAL_DURATION) * width;
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(0, height - 3, width, 3);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(0, height - 3, progW, 3);

      if (t >= TOTAL_DURATION) {
        finishIntro();
        return;
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      if (orientTimer !== null) window.clearTimeout(orientTimer);
      audio.stopIntroScore();
      stopTTS();
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', handleOrientation);
      window.visualViewport?.removeEventListener('resize', resize);
    };
  }, [language]);

  const handleToggleMute = () => {
    unlockNarrationAndMusic(false);
    const next = audio.toggleMute();
    mutedRef.current = next;
    setMuted(next);
    if (next) stopTTS();
  };

  return (
    <div
      dir={language === 'ar' ? 'rtl' : 'ltr'}
      className="full-viewport"
      onClick={() => {
        if (audioHint) {
          unlockNarrationAndMusic(true);
        }
      }}
      style={{
        position: 'fixed',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        width: '100%',
        zIndex: 60,
        backgroundColor: '#02050a',
        opacity: fadeOut ? 0 : 1,
        transition: 'opacity 340ms ease',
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

      {audioHint && !muted && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            unlockNarrationAndMusic(true);
          }}
          style={{
            position: 'fixed',
            bottom: '108px',
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '10px 20px',
            borderRadius: '14px',
            backgroundColor: 'rgba(245, 158, 11, 0.95)',
            border: '2px solid rgba(254, 243, 199, 0.9)',
            color: '#0f172a',
            fontFamily: 'Cairo, Tajawal, sans-serif',
            fontWeight: 800,
            fontSize: '14px',
            whiteSpace: 'nowrap',
            boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
            zIndex: 62,
          }}
        >
          {script.enableAudio}
        </button>
      )}

      {missingVoiceHint && !audioHint && !muted && (
        <div
          style={{
            position: 'fixed',
            bottom: '104px',
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '8px 16px',
            borderRadius: '12px',
            backgroundColor: 'rgba(15, 23, 42, 0.9)',
            border: '1px solid rgba(251, 191, 36, 0.55)',
            color: '#fde68a',
            fontFamily: 'Cairo, Tajawal, sans-serif',
            fontWeight: 700,
            fontSize: '12px',
            maxWidth: '90vw',
            textAlign: 'center',
            pointerEvents: 'none',
            zIndex: 61,
          }}
        >
          {language === 'ar'
            ? 'ثبّت حزمة الصوت العربي من إعدادات الجهاز لسماع التعليق'
            : 'Install a speech voice pack in device settings for narration'}
        </div>
      )}

      {subtitle && (
        <div
          style={{
            position: 'fixed',
            bottom: 'max(28px, env(safe-area-inset-bottom, 28px))',
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '10px 20px',
            borderRadius: '14px',
            backgroundColor: 'rgba(6, 14, 26, 0.88)',
            border: '1px solid rgba(255, 255, 255, 0.22)',
            color: subtitleColor,
            fontFamily: 'Cairo, Tajawal, sans-serif',
            fontWeight: 800,
            fontSize: 'clamp(14px, 2.5vw, 21px)',
            maxWidth: '92vw',
            textAlign: 'center',
            lineHeight: 1.45,
            pointerEvents: 'none',
            boxShadow: '0 8px 28px rgba(0,0,0,0.55)',
          }}
        >
          {subtitle}
        </div>
      )}

      <div
        style={{
          position: 'fixed',
          top: 'max(14px, env(safe-area-inset-top, 14px))',
          left: 'max(14px, env(safe-area-inset-left, 14px))',
          right: 'max(14px, env(safe-area-inset-right, 14px))',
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
          aria-label={muted ? script.unmuteLabel : script.muteLabel}
          style={{
            pointerEvents: 'auto',
            minWidth: '42px',
            minHeight: '42px',
            borderRadius: '12px',
            border: '1px solid rgba(255,255,255,0.22)',
            backgroundColor: 'rgba(10, 22, 36, 0.78)',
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
            padding: '0 16px',
            borderRadius: '12px',
            border: '1px solid rgba(251, 191, 36, 0.6)',
            backgroundColor: 'rgba(10, 22, 36, 0.82)',
            color: '#fde68a',
            fontFamily: 'Cairo, Tajawal, sans-serif',
            fontWeight: 700,
            fontSize: '13px',
          }}
        >
          {script.skip}
        </button>
      </div>
    </div>
  );
}
