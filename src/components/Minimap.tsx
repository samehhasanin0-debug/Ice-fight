import { MAINLAND_SHORE_RADIUS, OUTER_ISLANDS } from '../game/terrain';
import type { MinimapEntity } from '../game/types';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerRotY: number;
  entities: MinimapEntity[];
  size?: number;
}

export function Minimap({ playerX, playerZ, playerRotY, entities, size = 76 }: MinimapProps) {
  const center = size / 2;
  // Archipelago scale so mainland + 3 distant islands + boat remain legible
  const scale = size / 290;
  const maxR = center - 5;

  const toMap = (wx: number, wz: number) => ({
    x: center + (wx - playerX) * scale,
    y: center + (wz - playerZ) * scale,
  });

  const mainlandCenter = toMap(0, 0);

  return (
    <div
      className="relative rounded-full overflow-hidden border border-sky-200/35 bg-[#08243b] shadow-md pointer-events-none shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <clipPath id="minimapClip">
            <circle cx={center} cy={center} r={center - 1} />
          </clipPath>
        </defs>

        <g clipPath="url(#minimapClip)">
          {/* Mainland snow island silhouette */}
          <circle
            cx={mainlandCenter.x}
            cy={mainlandCenter.y}
            r={MAINLAND_SHORE_RADIUS * scale}
            fill="rgba(226,238,250,0.28)"
            stroke="rgba(186,230,253,0.45)"
            strokeWidth="0.9"
          />

          {/* Outer arctic islands silhouettes */}
          {OUTER_ISLANDS.map((isl) => {
            const p = toMap(isl.x, isl.z);
            return (
              <circle
                key={isl.id}
                cx={p.x}
                cy={p.y}
                r={Math.max(4, isl.radius * scale)}
                fill="rgba(226,238,250,0.34)"
                stroke="rgba(56,189,248,0.6)"
                strokeWidth="0.9"
              />
            );
          })}
        </g>

        <circle cx={center} cy={center} r={maxR} fill="none" stroke="rgba(148,185,220,0.2)" strokeWidth="0.8" />
        <line x1={center} y1={5} x2={center} y2={size - 5} stroke="rgba(148,185,220,0.12)" strokeWidth="0.8" />
        <line x1={5} y1={center} x2={size - 5} y2={center} stroke="rgba(148,185,220,0.12)" strokeWidth="0.8" />

        {entities.map((ent, idx) => {
          let dx = (ent.x - playerX) * scale;
          let dz = (ent.z - playerZ) * scale;
          const dist = Math.hypot(dx, dz);
          if (dist > maxR) {
            dx = (dx / dist) * maxR;
            dz = (dz / dist) * maxR;
          }
          const cx = center + dx;
          const cy = center + dz;

          if (ent.kind === 'home') {
            return (
              <rect
                key={`home-${idx}`}
                x={cx - 3.2}
                y={cy - 3.2}
                width={6.4}
                height={6.4}
                rx={1.2}
                fill="#f59e0b"
                stroke="#fffbeb"
                strokeWidth="0.9"
              />
            );
          }
          if (ent.kind === 'boat') {
            return (
              <polygon
                key={`boat-${idx}`}
                points={`${cx},${cy - 4.2} ${cx + 3.6},${cy} ${cx},${cy + 4.2} ${cx - 3.6},${cy}`}
                fill="#22d3ee"
                stroke="#ecfeff"
                strokeWidth="0.9"
              />
            );
          }
          if (ent.kind === 'friend') {
            return (
              <circle
                key={`fr-${idx}`}
                cx={cx}
                cy={cy}
                r={3.5}
                fill="#38bdf8"
                stroke="#ffffff"
                strokeWidth="1"
              />
            );
          }
          if (ent.kind === 'soldier') {
            return <circle key={`sd-${idx}`} cx={cx} cy={cy} r={2} fill="#4ade80" />;
          }
          if (ent.kind === 'enemySoldier') {
            return (
              <circle
                key={`es-${idx}`}
                cx={cx}
                cy={cy}
                r={2.1}
                fill="#f43f5e"
              />
            );
          }
          if (ent.kind === 'islandRival') {
            return (
              <polygon
                key={`irv-${idx}`}
                points={`${cx},${cy - 4.4} ${cx + 4},${cy + 3.2} ${cx - 4},${cy + 3.2}`}
                fill="#a855f7"
                stroke="#fde047"
                strokeWidth="0.9"
              />
            );
          }
          if (ent.kind === 'islandRivalCaptured') {
            return (
              <circle
                key={`irc-${idx}`}
                cx={cx}
                cy={cy}
                r={3.2}
                fill="#10b981"
                stroke="#fde047"
                strokeWidth="0.9"
              />
            );
          }
          if (ent.kind === 'rival') {
            return (
              <polygon
                key={`rv-${idx}`}
                points={`${cx},${cy - 4} ${cx + 3.6},${cy + 2.8} ${cx - 3.6},${cy + 2.8}`}
                fill="#ef4444"
                stroke="#fee2e2"
                strokeWidth="0.7"
              />
            );
          }
          if (ent.kind === 'rivalCaptured') {
            return (
              <circle
                key={`rc-${idx}`}
                cx={cx}
                cy={cy}
                r={3.0}
                fill="#10b981"
                stroke="#ecfdf5"
                strokeWidth="0.7"
              />
            );
          }
          if (ent.kind === 'crate') {
            return <rect key={`cr-${idx}`} x={cx - 1.6} y={cy - 1.6} width={3.2} height={3.2} fill="#38bdf8" />;
          }
          return (
            <circle
              key={`en-${idx}`}
              cx={cx}
              cy={cy}
              r={ent.kind === 'bear' ? 2.4 : 1.7}
              fill={ent.kind === 'bear' ? '#fb923c' : '#fca5a5'}
            />
          );
        })}

        <g transform={`translate(${center}, ${center}) rotate(${(-playerRotY * 180) / Math.PI + 180})`}>
          <polygon points="0,-4.5 3.2,3.6 0,1.8 -3.2,3.6" fill="#ffffff" />
        </g>
      </svg>
    </div>
  );
}
