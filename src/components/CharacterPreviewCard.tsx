import { useEffect, useRef } from 'react';
import { UI_TEXT } from '../game/i18n';
import type { CharacterAppearance, Gender, Language } from '../game/types';

interface CharacterPreviewCardProps {
  language: Language;
  playerName: string;
  gender: Gender;
  appearance: CharacterAppearance;
}

/** Chrome 1 / Android 10 WebView safe rounded-rectangle path helper (avoids ctx.roundRect). */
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

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return hex;
  const r = Math.max(0, Math.min(255, Math.round(((num >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((num >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((num & 255) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

export function CharacterPreviewCard({
  language,
  playerName,
  gender,
  appearance,
}: CharacterPreviewCardProps) {
  const t = UI_TEXT[language];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ gender, appearance });
  stateRef.current = { gender, appearance };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 176;
    const H = 228;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const flakes = Array.from({ length: 22 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      r: 1 + (i % 3) * 0.65,
      vy: 0.14 + (i % 4) * 0.04,
      a: 0.25 + (i % 4) * 0.14,
    }));

    let rafId = 0;
    const start = performance.now();

    const drawFaceShape = (shape: CharacterAppearance['faceShape'], skin: string, skinDark: string) => {
      const grad = ctx.createRadialGradient(-4, -5, 2, 0, 2, 24);
      grad.addColorStop(0, skin);
      grad.addColorStop(1, skinDark);
      ctx.fillStyle = grad;
      ctx.beginPath();
      if (shape === 'square') {
        addRoundRect(ctx, -17, -18, 34, 34, 8);
      } else if (shape === 'round') {
        ctx.ellipse(0, -1, 18.5, 17, 0, 0, Math.PI * 2);
      } else if (shape === 'sharp') {
        ctx.moveTo(0, -19);
        ctx.quadraticCurveTo(17, -17, 15, 0);
        ctx.quadraticCurveTo(11, 13, 0, 19);
        ctx.quadraticCurveTo(-11, 13, -15, 0);
        ctx.quadraticCurveTo(-17, -17, 0, -19);
        ctx.closePath();
      } else {
        // oval
        ctx.ellipse(0, 0, 16, 18.5, 0, 0, Math.PI * 2);
      }
      ctx.fill();
    };

    const drawFrame = (now: number) => {
      const t = (now - start) / 1000;
      const { gender: g, appearance: app } = stateRef.current;
      const isMale = g === 'male';

      const hair = app.hairColor;
      const hairDark = shadeHex(hair, 0.72);
      const jacket = app.jacketColor;
      const jacketLight = shadeHex(jacket, 1.24);
      const jacketDark = shadeHex(jacket, 0.66);
      const boot = app.bootColor;
      const bootDark = shadeHex(boot, 0.58);
      const bootLight = shadeHex(boot, 1.22);

      // Arctic backdrop gradient inside preview frame
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#091b30');
      bg.addColorStop(0.55, '#133252');
      bg.addColorStop(1, '#1e486d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Soft aurora ribbon
      ctx.save();
      const au = ctx.createLinearGradient(0, 16, W, 86);
      au.addColorStop(0, 'rgba(52,211,153,0)');
      au.addColorStop(0.5, 'rgba(56,189,248,0.18)');
      au.addColorStop(1, 'rgba(45,212,191,0)');
      ctx.fillStyle = au;
      ctx.beginPath();
      ctx.moveTo(0, 56 + Math.sin(t * 0.9) * 6);
      ctx.quadraticCurveTo(W * 0.5, 22 + Math.cos(t * 0.8) * 8, W, 52 + Math.sin(t * 1.1) * 6);
      ctx.lineTo(W, 88);
      ctx.lineTo(0, 92);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Subtle glowing snow pedestal
      const ped = ctx.createRadialGradient(W / 2, 198, 6, W / 2, 198, 66);
      ped.addColorStop(0, 'rgba(224,242,254,0.85)');
      ped.addColorStop(0.65, 'rgba(125,211,252,0.38)');
      ped.addColorStop(1, 'rgba(14,116,144,0)');
      ctx.fillStyle = ped;
      ctx.beginPath();
      ctx.ellipse(W / 2, 198, 66, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(15,23,42,0.42)';
      ctx.beginPath();
      ctx.ellipse(W / 2, 198, 34, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Gentle idle animation
      const breath = Math.sin(t * 2.4) * 1.8;
      const headBob = Math.sin(t * 2.4 - 0.5) * 1.4;
      const blink = t % 4.1 > 3.92;
      const shoulderHalf = isMale ? 26 : 22;
      const torsoW = isMale ? 48 : 40;
      const pantsColor = isMale ? '#1f2937' : '#26303d';

      ctx.save();
      ctx.translate(W / 2, 194);

      // Legs
      ctx.fillStyle = pantsColor;
      ctx.beginPath();
      addRoundRect(ctx, -18, -56, 14, 34, 5);
      addRoundRect(ctx, 4, -56, 14, 34, 5);
      ctx.fill();

      // Customized Boots / Shoes
      const drawBoot = (bx: number, flip: number) => {
        ctx.save();
        ctx.translate(bx, -26);
        // Boot shaft
        const bg2 = ctx.createLinearGradient(-8, 0, 8, 22);
        bg2.addColorStop(0, bootLight);
        bg2.addColorStop(0.55, boot);
        bg2.addColorStop(1, bootDark);
        ctx.fillStyle = bg2;
        ctx.beginPath();
        addRoundRect(ctx, -8, -4, 16, 24, 5);
        ctx.fill();

        // Boot fur cuff
        ctx.fillStyle = '#e7e0d2';
        ctx.beginPath();
        addRoundRect(ctx, -9, -7, 18, 6.5, 3);
        ctx.fill();

        // Boot toe box
        ctx.fillStyle = boot;
        ctx.beginPath();
        addRoundRect(ctx, flip < 0 ? -11 : -8, 16, 19, 10, 4);
        ctx.fill();

        // Boot sole
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        addRoundRect(ctx, flip < 0 ? -12 : -8, 24, 20, 4.5, 2);
        ctx.fill();

        // Highlight stitch
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, 1);
        ctx.lineTo(0, 15);
        ctx.stroke();
        ctx.restore();
      };
      drawBoot(-11, -1);
      drawBoot(11, 1);

      // Arms behind/beside torso
      const drawArm = (side: number) => {
        ctx.save();
        ctx.translate(side * (shoulderHalf + 1), -106 + breath * 0.6);
        ctx.rotate(side * -0.14);
        const ag = ctx.createLinearGradient(-7, 0, 7, 42);
        ag.addColorStop(0, jacketLight);
        ag.addColorStop(1, jacketDark);
        ctx.fillStyle = ag;
        ctx.beginPath();
        addRoundRect(ctx, -7.5, -2, 15, 42, 7);
        ctx.fill();
        // Fur sleeve cuff
        ctx.fillStyle = '#e7e0d2';
        ctx.beginPath();
        addRoundRect(ctx, -8, 35, 16, 6, 3);
        ctx.fill();
        // Gloved hand
        ctx.fillStyle = '#3b2416';
        ctx.beginPath();
        ctx.arc(0, 45, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawArm(-1);
      drawArm(1);

      // Arctic Parka Torso
      const tg = ctx.createLinearGradient(-torsoW / 2, -112, torsoW / 2, -52);
      tg.addColorStop(0, jacketLight);
      tg.addColorStop(0.55, jacket);
      tg.addColorStop(1, jacketDark);
      ctx.fillStyle = tg;
      ctx.beginPath();
      addRoundRect(ctx, -torsoW / 2, -112 + breath * 0.5, torsoW, 60, 14);
      ctx.fill();

      // Parka bottom fur hem
      ctx.fillStyle = '#ece5d8';
      ctx.beginPath();
      addRoundRect(ctx, -torsoW / 2 - 2, -57 + breath * 0.4, torsoW + 4, 8.5, 4);
      ctx.fill();

      // Zipper
      ctx.fillStyle = 'rgba(226,232,240,0.65)';
      ctx.fillRect(-1.5, -104 + breath * 0.5, 3, 47);

      // Belt & gold buckle
      ctx.fillStyle = '#3b2416';
      ctx.beginPath();
      addRoundRect(ctx, -torsoW / 2 - 1, -78 + breath * 0.4, torsoW + 2, 7.5, 2.5);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      addRoundRect(ctx, -6, -79 + breath * 0.4, 12, 9.5, 2);
      ctx.fill();

      // Warm waving scarf
      const scarfWave = Math.sin(t * 3.1) * 3.2;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(6, -109 + breath * 0.5);
      ctx.quadraticCurveTo(24, -104 + scarfWave, 29, -86 + scarfWave);
      ctx.lineTo(22, -83 + scarfWave);
      ctx.quadraticCurveTo(17, -97 + scarfWave, 3, -102 + breath * 0.5);
      ctx.closePath();
      ctx.fill();

      // Collar fur rim
      ctx.fillStyle = '#f1eadc';
      ctx.beginPath();
      ctx.ellipse(0, -110 + breath * 0.5, shoulderHalf - 2, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Head group
      ctx.save();
      ctx.translate(0, -135 + headBob);

      // Back hood dome
      ctx.fillStyle = jacketDark;
      ctx.beginPath();
      ctx.arc(0, -1, 24.5, 0, Math.PI * 2);
      ctx.fill();

      // Female side braid behind face edge
      if (!isMale) {
        ctx.fillStyle = hair;
        ctx.beginPath();
        addRoundRect(ctx, -23, -1, 9, 36, 4.5);
        ctx.fill();
        ctx.fillStyle = hairDark;
        for (let y = 7; y < 30; y += 7) {
          ctx.beginPath();
          ctx.moveTo(-23, y);
          ctx.lineTo(-14, y + 3);
          ctx.stroke();
        }
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        addRoundRect(ctx, -23.5, 27, 10, 4, 2);
        ctx.fill();
      }

      // Hood fur ring
      ctx.strokeStyle = '#f1eadc';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 1, 20.5, 0, Math.PI * 2);
      ctx.stroke();

      // Face silhouette (oval / square / round / sharp)
      drawFaceShape(app.faceShape, isMale ? '#e9bfa1' : '#f2cfb4', isMale ? '#c89572' : '#d6ab8b');

      // Hair crown / bangs
      ctx.fillStyle = hair;
      if (isMale) {
        ctx.beginPath();
        ctx.arc(0, -5, 16.2, Math.PI * 1.03, Math.PI * 1.97);
        ctx.quadraticCurveTo(8, -11, 0, -12.5);
        ctx.quadraticCurveTo(-8, -11, -16, -6);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, -5, 17, Math.PI, Math.PI * 2);
        ctx.quadraticCurveTo(10, -4, 3, -10);
        ctx.quadraticCurveTo(-4, -3, -17, -5);
        ctx.closePath();
        ctx.fill();
      }

      // Male beard matching hairColor and face shape
      if (isMale) {
        ctx.fillStyle = hair;
        ctx.beginPath();
        if (app.faceShape === 'square') {
          addRoundRect(ctx, -15, 4, 30, 13, 4);
        } else if (app.faceShape === 'sharp') {
          ctx.moveTo(-14, 3);
          ctx.quadraticCurveTo(0, 22, 14, 3);
          ctx.quadraticCurveTo(0, 8, -14, 3);
        } else {
          ctx.arc(0, 4, app.faceShape === 'round' ? 16.2 : 14.8, 0.08, Math.PI - 0.08);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = hairDark;
        ctx.beginPath();
        ctx.ellipse(0, 6.5, 6.5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Eyes & brows
      ctx.fillStyle = hairDark;
      ctx.beginPath();
      ctx.rect(-9.5, -6.5, 6.5, isMale ? 2.2 : 1.5);
      ctx.rect(3, -6.5, 6.5, isMale ? 2.2 : 1.5);
      ctx.fill();

      if (blink) {
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-9, -1);
        ctx.lineTo(-3.5, -1);
        ctx.moveTo(3.5, -1);
        ctx.lineTo(9, -1);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-6, -1, 3.0, 0, Math.PI * 2);
        ctx.arc(6, -1, 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-6, -1, 1.55, 0, Math.PI * 2);
        ctx.arc(6, -1, 1.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-6.6, -1.7, 0.6, 0, Math.PI * 2);
        ctx.arc(5.4, -1.7, 0.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Nose & friendly confident smile
      ctx.fillStyle = isMale ? '#bf8663' : '#cf9b7c';
      ctx.beginPath();
      ctx.ellipse(0, 2.5, 2.1, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isMale ? '#e9c7ae' : '#9f4f4d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 6.2, 4.5, 0.25, Math.PI - 0.25);
      ctx.stroke();

      // Subtle warm cheeks
      ctx.fillStyle = isMale ? 'rgba(220,100,90,0.14)' : 'rgba(244,114,182,0.22)';
      ctx.beginPath();
      ctx.ellipse(-9.5, 3.2, 3, 1.6, 0, 0, Math.PI * 2);
      ctx.ellipse(9.5, 3.2, 3, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore(); // end head
      ctx.restore(); // end character

      // Gentle falling snow foreground
      ctx.fillStyle = '#f8fafc';
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        const fy = (f.y + t * f.vy) % 1;
        const fx = (f.x + Math.sin(t + i) * 0.03 + 1) % 1;
        ctx.globalAlpha = f.a;
        ctx.beginPath();
        ctx.arc(fx * W, fy * H, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="flex flex-col items-center gap-1.5 shrink-0">
      <div className="relative rounded-2xl overflow-hidden border-2 border-sky-300/40 bg-[#091b30] shadow-xl">
        <canvas
          ref={canvasRef}
          className="block w-[154px] h-[200px] sm:w-[176px] sm:h-[228px]"
        />
        <div
          className={`absolute top-2 ${
            language === 'ar' ? 'right-2' : 'left-2'
          } px-2 py-0.5 rounded-md bg-[rgba(6,16,28,0.82)] border border-white/15 text-[10px] font-bold text-sky-200`}
        >
          {gender === 'male' ? t.male : t.female}
        </div>
      </div>
      <div className="max-w-[170px] truncate text-xs font-extrabold text-amber-300">
        {playerName.trim() || t.defaultName}
      </div>
    </div>
  );
}
