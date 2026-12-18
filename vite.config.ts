import postcssCascadeLayers from '@csstools/postcss-cascade-layers';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import {transform as lightningTransform} from 'lightningcss';
import path from 'path';
import postcss from 'postcss';
import {defineConfig, type Plugin} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

function oklchToRgba(l: number, c: number, hDeg: number, alpha = 1): string {
  const h = ((hDeg || 0) * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;

  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;

  const rLin = 4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const gLin = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const bLin = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3;

  const toSrgb = (v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    return Math.round(
      (clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055) * 255
    );
  };
  const r = toSrgb(rLin);
  const g = toSrgb(gLin);
  const bl = toSrgb(bLin);
  const al = Math.max(0, Math.min(1, alpha));
  return al >= 0.999 ? `rgb(${r},${g},${bl})` : `rgba(${r},${g},${bl},${Number(al.toFixed(3))})`;
}

function parseColorToRgba(input: string): [number, number, number, number] | null {
  const s = input.trim().toLowerCase();
  if (s === 'transparent') return [0, 0, 0, 0];
  if (s === 'white') return [255, 255, 255, 1];
  if (s === 'black') return [0, 0, 0, 1];
  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16),
        parseInt(hex[1] + hex[1], 16),
        parseInt(hex[2] + hex[2], 16),
        1,
      ];
    }
    if (hex.length === 6) {
      return [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16),
        1,
      ];
    }
    if (hex.length === 8) {
      return [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16),
        parseInt(hex.slice(6, 8), 16) / 255,
      ];
    }
  }
  const rgbMatch = s.match(/^rgba?\(([^)]+)\)$/);
  if (rgbMatch) {
    const parts = rgbMatch[1].split(/[,\s/]+/).filter(Boolean);
    if (parts.length >= 3) {
      return [Number(parts[0]), Number(parts[1]), Number(parts[2]), parts[3] !== undefined ? Number(parts[3]) : 1];
    }
  }
  const okMatch = s.match(/^oklch\(([^)]+)\)$/);
  if (okMatch) {
    const parts = okMatch[1].split(/[\s/]+/).filter(Boolean);
    if (parts.length >= 3) {
      const l = parts[0].endsWith('%') ? parseFloat(parts[0]) / 100 : parseFloat(parts[0]);
      const c = parseFloat(parts[1]);
      const h = parseFloat(parts[2]);
      const a =
        parts[3] !== undefined
          ? parts[3].endsWith('%')
            ? parseFloat(parts[3]) / 100
            : parseFloat(parts[3])
          : 1;
      const converted = oklchToRgba(l, c, h, a);
      return parseColorToRgba(converted);
    }
  }
  return null;
}

function replaceColorMix(value: string, vars: Map<string, string>): string {
  let out = value;
  let safety = 0;
  while (out.toLowerCase().includes('color-mix(') && safety++ < 32) {
    const start = out.toLowerCase().indexOf('color-mix(');
    let depth = 0;
    let end = -1;
    for (let i = start + 10; i < out.length; i++) {
      if (out[i] === '(') depth++;
      else if (out[i] === ')') {
        if (depth === 0) {
          end = i;
          break;
        }
        depth--;
      }
    }
    if (end === -1) break;
    const inner = out.slice(start + 10, end);
    // Split top-level commas
    const parts: string[] = [];
    let d = 0;
    let last = 0;
    for (let i = 0; i < inner.length; i++) {
      if (inner[i] === '(') d++;
      else if (inner[i] === ')') d--;
      else if (inner[i] === ',' && d === 0) {
        parts.push(inner.slice(last, i).trim());
        last = i + 1;
      }
    }
    parts.push(inner.slice(last).trim());

    let replacement: string | null = null;
    if (parts.length >= 3 && parts[0].toLowerCase().startsWith('in ')) {
      const resolvePart = (raw: string): { color: string; pct: number | null } => {
        let part = raw.trim();
        let pct: number | null = null;
        const pctMatch = part.match(/\s+([0-9.]+)%$/);
        if (pctMatch) {
          pct = parseFloat(pctMatch[1]) / 100;
          part = part.slice(0, part.length - pctMatch[0].length).trim();
        }
        for (let k = 0; k < 3; k++) {
          part = part.replace(/var\(\s*(--[a-z0-9-]+)\s*\)/gi, (m, name) => vars.get(name) ?? m);
        }
        return { color: part, pct };
      };
      const a = resolvePart(parts[1]);
      const b = resolvePart(parts[2]);
      const rgbaA = parseColorToRgba(a.color);
      const rgbaB = parseColorToRgba(b.color);
      if (rgbaA && b.color === 'transparent' && a.pct !== null) {
        replacement = `rgba(${rgbaA[0]},${rgbaA[1]},${rgbaA[2]},${Number((rgbaA[3] * a.pct).toFixed(3))})`;
      } else if (rgbaA && rgbaB) {
        const wA = a.pct !== null ? a.pct : b.pct !== null ? 1 - b.pct : 0.5;
        const wB = 1 - wA;
        const r = Math.round(rgbaA[0] * wA + rgbaB[0] * wB);
        const g = Math.round(rgbaA[1] * wA + rgbaB[1] * wB);
        const bl = Math.round(rgbaA[2] * wA + rgbaB[2] * wB);
        const al = rgbaA[3] * wA + rgbaB[3] * wB;
        replacement = al >= 0.999 ? `rgb(${r},${g},${bl})` : `rgba(${r},${g},${bl},${Number(al.toFixed(3))})`;
      } else if (rgbaA && a.pct !== null) {
        replacement = `rgba(${rgbaA[0]},${rgbaA[1]},${rgbaA[2]},${Number((rgbaA[3] * a.pct).toFixed(3))})`;
      } else if (a.color === 'currentcolor' && a.pct !== null) {
        replacement = `rgba(255,255,255,${Number(a.pct.toFixed(3))})`;
      }
    }
    if (!replacement) break;
    out = out.slice(0, start) + replacement + out.slice(end + 1);
  }
  return out;
}

function android10CssCompatPlugin(): Plugin {
  return {
    name: 'android10-css-compat',
    apply: 'build',
    enforce: 'post',
    async generateBundle(_options, bundle) {
      for (const fileName of Object.keys(bundle)) {
        if (!fileName.endsWith('.css')) continue;
        const asset = bundle[fileName];
        if (asset.type !== 'asset') continue;
        const rawCss =
          typeof asset.source === 'string'
            ? asset.source
            : Buffer.from(asset.source).toString('utf8');

        // 1. Unwrap all CSS @layer blocks into standard flat rules (Chrome 74-98 support)
        const unwrapped = await postcss([
          postcssCascadeLayers({onRevertLayerKeyword: 'warn'}),
        ]).process(rawCss, {from: undefined});

        // 2. Collect :root / :host custom properties (--color-* etc.) and flatten Tailwind v4 modern CSS
        const root = postcss.parse(unwrapped.css);
        const cssVars = new Map<string, string>();
        root.walkDecls(/^--/, (decl) => {
          if (!cssVars.has(decl.prop) || decl.parent?.type === 'rule' && (decl.parent.selector.includes(':root') || decl.parent.selector.includes(':host'))) {
            cssVars.set(decl.prop, decl.value.trim());
          }
        });
        // Resolve oklch() inside custom properties
        cssVars.forEach((val, key) => {
          const parsed = parseColorToRgba(val);
          if (parsed && val.toLowerCase().startsWith('oklch(')) {
            cssVars.set(
              key,
              parsed[3] >= 0.999
                ? `rgb(${parsed[0]},${parsed[1]},${parsed[2]})`
                : `rgba(${parsed[0]},${parsed[1]},${parsed[2]},${Number(parsed[3].toFixed(3))})`
            );
          }
        });

        // Drop @property blocks (unsupported < Chrome 85) and unwrap @supports (color: color-mix(...))
        root.walkAtRules('property', (rule) => {
          rule.remove();
        });
        root.walkAtRules('supports', (rule) => {
          const p = rule.params;
          if (p.includes('color-mix') || p.includes('-webkit-hyphens') || p.includes('-moz-orient')) {
            if (p.includes('color-mix')) {
              rule.replaceWith(rule.nodes);
            } else {
              // Keep Tailwind's --tw-* variable defaults so transforms/borders/shadows have initial values
              rule.replaceWith(rule.nodes);
            }
          }
        });

        // Convert oklch(), color-mix(), inset, and standalone translate/scale/rotate
        root.walkDecls((decl) => {
          if (decl.value.includes('color-mix(')) {
            decl.value = replaceColorMix(decl.value, cssVars);
          }
          if (decl.value.toLowerCase().includes('oklch(')) {
            decl.value = decl.value.replace(/oklch\(([^)]+)\)/gi, (full) => {
              const rgba = parseColorToRgba(full);
              if (!rgba) return full;
              return rgba[3] >= 0.999
                ? `rgb(${rgba[0]},${rgba[1]},${rgba[2]})`
                : `rgba(${rgba[0]},${rgba[1]},${rgba[2]},${Number(rgba[3].toFixed(3))})`;
            });
          }
          if (decl.prop === 'inset') {
            const parts = decl.value.trim().split(/\s+/);
            const [t, r = t, b = t, l = r] = parts;
            decl.cloneBefore({prop: 'top', value: t});
            decl.cloneBefore({prop: 'right', value: r});
            decl.cloneBefore({prop: 'bottom', value: b});
            decl.cloneBefore({prop: 'left', value: l});
            decl.remove();
          } else if (decl.prop === 'translate') {
            const parts = decl.value.trim().split(/\s+/);
            decl.prop = 'transform';
            decl.value = parts.length >= 2 ? `translate(${parts[0]}, ${parts[1]})` : `translate(${parts[0]})`;
          } else if (decl.prop === 'scale') {
            const parts = decl.value.trim().split(/\s+/);
            decl.prop = 'transform';
            decl.value = parts.length >= 2 ? `scale(${parts[0]}, ${parts[1]})` : `scale(${parts[0]})`;
          } else if (decl.prop === 'rotate') {
            decl.prop = 'transform';
            decl.value = `rotate(${decl.value.trim()})`;
          }
        });

        // 3. Rewrite @media range syntax & vendor prefixes with lightningcss targeting Chrome/Android 74
        const processed = lightningTransform({
          filename: fileName,
          code: Buffer.from(root.toString()),
          minify: true,
          targets: {
            chrome: 74 << 16,
            android: 74 << 16,
          },
        });
        asset.source = Buffer.from(processed.code).toString('utf8');
      }
    },
  };
}

export default defineConfig(() => {
  return {
    base: './',
    build: {
      target: ['es2018', 'chrome80'],
      cssTarget: 'chrome80',
      sourcemap: false,
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: null,
        includeAssets: [
          'favicon.ico',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'صراع الحياة — لعبة البقاء الجليدية',
          short_name: 'صراع الحياة',
          description:
            'لعبة بقاء ثلاثية الأبعاد في منطقة جليدية: ابنِ مأواك، دافع عنه بالأسلحة والحراس والأبراج، ونافس الآخرين.',
          lang: 'ar',
          dir: 'rtl',
          theme_color: '#0f1b2b',
          background_color: '#0d1929',
          display: 'fullscreen',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      android10CssCompatPlugin(),
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
