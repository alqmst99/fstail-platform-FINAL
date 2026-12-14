'use client';
// apps/web/components/audit/score-display.tsx
import { GRADE_COLORS, GRADE_LABELS, type ScoreResult } from '../../lib/audit-api';

interface ScoreDisplayProps {
  result: ScoreResult;
  size?: 'sm' | 'lg';
}

export function ScoreDisplay({ result, size = 'lg' }: ScoreDisplayProps) {
  const { finalScore, grade, scoredSections, totalSections, isComplete } = result;
  const publicScore = finalScore === null ? null : Math.round(finalScore * 10);

  const dim = size === 'lg' ? 120 : 72;
  const stroke = size === 'lg' ? 8 : 5;
  const r = (dim - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const pct = publicScore !== null ? publicScore / 100 : 0;
  const offset = circumference * (1 - pct);
  const color = grade ? GRADE_COLORS[grade] : '#334155';

  return (
    <div className={`flex min-w-0 items-center gap-3 ${size === 'lg' ? 'flex-row sm:flex-col sm:gap-2' : 'flex-col gap-2'}`}>

      {/* Ring */}
      <div
        className={size === 'lg' ? 'relative h-24 w-24 shrink-0 sm:h-28 sm:w-28' : 'relative h-[72px] w-[72px] shrink-0'}
      >
        <svg viewBox={`0 0 ${dim} ${dim}`} className="h-full w-full" style={{ transform: 'rotate(-90deg)' }}>
          {/* Track */}
          <circle
            cx={dim / 2} cy={dim / 2} r={r}
            fill="none"
            stroke="#1e293b"
            strokeWidth={stroke}
          />
          {/* Progress */}
          <circle
            cx={dim / 2} cy={dim / 2} r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 0.5s ease, stroke 0.3s ease' }}
          />
        </svg>

        {/* Center text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {publicScore !== null ? (
            <>
              <span
                className={`font-bold tabular-nums leading-none ${size === 'lg' ? 'text-2xl' : 'text-lg'}`}
                style={{ color }}
              >
                {publicScore}
              </span>
              {size === 'lg' && (
                <span className="text-sm text-surface-200">/ 100</span>
              )}
            </>
          ) : (
            <span className="text-sm text-surface-300">N/A</span>
          )}
        </div>
      </div>

      {/* Grade badge */}
      {grade && (
        <div className={`flex min-w-0 flex-col ${size === 'lg' ? 'items-start sm:items-center' : 'items-center'}`}>
          <span
            className={`font-bold ${size === 'lg' ? 'text-2xl' : 'text-lg'}`}
            style={{ color }}
          >
            {grade}
          </span>
          {size === 'lg' && (
            <span className="text-sm text-surface-300">{GRADE_LABELS[grade]}</span>
          )}
        </div>
      )}

      {/* Progress text */}
      <span className="text-center text-xs leading-5 text-surface-300 sm:text-sm">
        {scoredSections}/{totalSections} secciones puntuadas
        {isComplete && ' ✓'}
      </span>
    </div>
  );
}
