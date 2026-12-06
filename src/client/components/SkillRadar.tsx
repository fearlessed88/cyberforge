import type { Lang, SkillMetric } from "../../shared/types";

interface SkillRadarProps {
  skills: SkillMetric[];
  lang: Lang;
}

export function SkillRadar({ skills, lang }: SkillRadarProps) {
  const size = 280;
  const center = size / 2;
  const maxRadius = 92;
  const count = skills.length || 5;
  const levels = [25, 50, 75, 100];

  const angleFor = (index: number) => (Math.PI * 2 * index) / count - Math.PI / 2;

  const pointAt = (index: number, pct: number) => {
    const angle = angleFor(index);
    const r = (pct / 100) * maxRadius;
    return {
      x: center + r * Math.cos(angle),
      y: center + r * Math.sin(angle),
    };
  };

  const dataPolygon = skills
    .map((s, idx) => {
      const p = pointAt(idx, Math.max(12, s.score));
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="flex flex-col items-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="h-64 w-64 overflow-visible">
        {levels.map((lvl) => {
          const pts = Array.from({ length: count }, (_, idx) => {
            const p = pointAt(idx, lvl);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(" ");
          return (
            <polygon
              key={lvl}
              points={pts}
              fill="none"
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth="1"
            />
          );
        })}

        {skills.map((_, idx) => {
          const end = pointAt(idx, 100);
          return (
            <line
              key={idx}
              x1={center}
              y1={center}
              x2={end.x}
              y2={end.y}
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth="1"
            />
          );
        })}

        {skills.length > 0 && (
          <polygon
            points={dataPolygon}
            fill="rgba(16, 185, 129, 0.22)"
            stroke="#10b981"
            strokeWidth="2"
          />
        )}

        {skills.map((s, idx) => {
          const p = pointAt(idx, Math.max(12, s.score));
          const lbl = pointAt(idx, 124);
          return (
            <g key={s.key}>
              <circle cx={p.x} cy={p.y} r="4" fill="#34d399" />
              <text
                x={lbl.x}
                y={lbl.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-slate-300 text-[10px] font-medium"
              >
                {s.label[lang]} ({s.score}%)
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
