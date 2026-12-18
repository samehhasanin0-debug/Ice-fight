import type { MinimapEntity } from '../game/types';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerRotY: number;
  entities: MinimapEntity[];
}

export function Minimap({ playerX, playerZ, playerRotY, entities }: MinimapProps) {
  const size = 96;
  const center = size / 2;
  const scale = 1.15;
  const maxR = center - 7;

  return (
    <div className="relative rounded-full overflow-hidden border border-white/25 bg-[rgba(10,22,36,0.72)] shadow-md pointer-events-none">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={center} cy={center} r={maxR} fill="none" stroke="rgba(148,185,220,0.18)" strokeWidth="1" />
        <circle cx={center} cy={center} r={maxR * 0.55} fill="none" stroke="rgba(148,185,220,0.14)" strokeWidth="1" />
        <line x1={center} y1={6} x2={center} y2={size - 6} stroke="rgba(148,185,220,0.12)" strokeWidth="1" />
        <line x1={6} y1={center} x2={size - 6} y2={center} stroke="rgba(148,185,220,0.12)" strokeWidth="1" />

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
                x={cx - 4}
                y={cy - 4}
                width={8}
                height={8}
                rx={1.5}
                fill="#f59e0b"
                stroke="#fffbeb"
                strokeWidth="1"
              />
            );
          }
          if (ent.kind === 'friend') {
            return (
              <circle
                key={`fr-${idx}`}
                cx={cx}
                cy={cy}
                r={4}
                fill="#38bdf8"
                stroke="#ffffff"
                strokeWidth="1.2"
              />
            );
          }
          if (ent.kind === 'soldier') {
            return (
              <circle
                key={`sd-${idx}`}
                cx={cx}
                cy={cy}
                r={2.5}
                fill="#4ade80"
              />
            );
          }
          if (ent.kind === 'enemySoldier') {
            return (
              <circle
                key={`es-${idx}`}
                cx={cx}
                cy={cy}
                r={2.7}
                fill="#f43f5e"
                stroke="#fff1f2"
                strokeWidth="0.6"
              />
            );
          }
          if (ent.kind === 'rival') {
            return (
              <polygon
                key={`rv-${idx}`}
                points={`${cx},${cy - 5} ${cx + 4.5},${cy + 3.5} ${cx - 4.5},${cy + 3.5}`}
                fill="#ef4444"
                stroke="#fee2e2"
                strokeWidth="0.8"
              />
            );
          }
          if (ent.kind === 'rivalCaptured') {
            return (
              <circle
                key={`rc-${idx}`}
                cx={cx}
                cy={cy}
                r={3.8}
                fill="#10b981"
                stroke="#ecfdf5"
                strokeWidth="0.9"
              />
            );
          }
          if (ent.kind === 'crate') {
            return <rect key={`cr-${idx}`} x={cx - 2} y={cy - 2} width={4} height={4} fill="#38bdf8" />;
          }
          return (
            <circle
              key={`en-${idx}`}
              cx={cx}
              cy={cy}
              r={ent.kind === 'bear' ? 3.2 : 2.3}
              fill={ent.kind === 'bear' ? '#fb923c' : '#fca5a5'}
            />
          );
        })}

        <g transform={`translate(${center}, ${center}) rotate(${(-playerRotY * 180) / Math.PI + 180})`}>
          <polygon points="0,-5 3.6,4 0,2 -3.6,4" fill="#ffffff" />
        </g>
      </svg>
    </div>
  );
}
