import { useId } from 'react';

interface StreakFlameBadgeProps {
  streak?: number;
  compact?: boolean;
}

interface FlameTier {
  width: number;
  height: number;
  outerColors: [string, string, string];
  innerColors: [string, string];
  glowColor: string;
  sparks: number;
  hasHalo: boolean;
  shape: 'single' | 'double' | 'plasma' | 'crown';
  label: string;
}

function getFlameTier(streak: number): FlameTier {
  if (streak >= 30) {
    return {
      width: 48,
      height: 52,
      outerColors: ['#fde047', '#ec4899', '#7e22ce'],
      innerColors: ['#ffffff', '#fef08a'],
      glowColor: 'rgba(236, 72, 153, 0.75)',
      sparks: 3,
      hasHalo: true,
      shape: 'crown',
      label: 'شعلة أسطورية',
    };
  }
  if (streak >= 21) {
    return {
      width: 42,
      height: 46,
      outerColors: ['#e0f2fe', '#06b6d4', '#1d4ed8'],
      innerColors: ['#ffffff', '#7dd3fc'],
      glowColor: 'rgba(56, 189, 248, 0.75)',
      sparks: 2,
      hasHalo: true,
      shape: 'plasma',
      label: 'شعلة زرقاء فائقة',
    };
  }
  if (streak >= 14) {
    return {
      width: 36,
      height: 40,
      outerColors: ['#fde047', '#f97316', '#dc2626'],
      innerColors: ['#fffbeb', '#fde047'],
      glowColor: 'rgba(249, 115, 22, 0.7)',
      sparks: 2,
      hasHalo: false,
      shape: 'double',
      label: 'لهب مزدوج متوهج',
    };
  }
  return {
    width: 30,
    height: 34,
    outerColors: ['#fef08a', '#fb923c', '#ea580c'],
    innerColors: ['#ffffff', '#fde047'],
    glowColor: 'rgba(251, 146, 60, 0.55)',
    sparks: 0,
    hasHalo: false,
    shape: 'single',
    label: 'شعلة المواظبة',
  };
}

/**
 * Animated SVG flame badge displaying the consecutive-day streak count inside.
 * Only renders when streak >= 7, scaling in size, silhouette, and intensity as streak grows.
 */
export function StreakFlameBadge({ streak = 0, compact = false }: StreakFlameBadgeProps) {
  const uid = useId().replace(/:/g, '');
  if (streak < 7) return null;

  const tier = getFlameTier(streak);
  const scale = compact ? 0.85 : 1;
  const width = Math.round(tier.width * scale);
  const height = Math.round(tier.height * scale);

  const outerGradId = 'flame-outer-' + uid;
  const innerGradId = 'flame-inner-' + uid;
  const haloGradId = 'flame-halo-' + uid;

  // Outer flame silhouette evolves across tiers
  const outerPath =
    tier.shape === 'crown'
      ? 'M32 3 C34 11 40 14 39 22 C43 17 47 11 46 6 C54 15 58 26 55 38 C53 50 43 58 32 58 C21 58 11 50 9 38 C6 26 10 15 18 6 C17 11 21 17 25 22 C24 14 30 11 32 3 Z'
      : tier.shape === 'plasma'
        ? 'M32 4 C35 13 43 17 42 26 C46 21 49 16 49 11 C55 20 57 30 54 40 C51 51 42 58 32 58 C22 58 13 51 10 40 C7 30 10 19 18 11 C18 17 21 22 24 26 C22 17 29 12 32 4 Z'
        : tier.shape === 'double'
          ? 'M32 6 C36 15 44 19 43 28 C46 24 48 19 48 15 C53 23 55 33 52 42 C49 51 41 58 32 58 C23 58 15 51 12 42 C9 32 13 21 20 14 C19 20 22 24 24 28 C23 19 28 14 32 6 Z'
          : 'M32 7 C37 16 47 23 49 34 C51 46 43 57 32 57 C21 57 13 46 15 34 C17 23 26 16 32 7 Z';

  const innerPath =
    'M32 23 C37 30 43 35 43 43 C43 50 38 55 32 55 C26 55 21 50 21 43 C21 35 27 30 32 23 Z';

  const fontSize = streak >= 100 ? 15 : streak >= 10 ? 18 : 20;
  const titleText = tier.label + ' — ' + streak + ' يوماً متتالياً بدون انقطاع';

  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center select-none"
      style={{
        width: width + 'px',
        height: height + 'px',
        filter: 'drop-shadow(0 0 8px ' + tier.glowColor + ')',
      }}
      title={titleText}
      aria-label={titleText}
    >
      <svg
        viewBox="0 0 64 64"
        width={width}
        height={height}
        className="overflow-visible"
      >
        <defs>
          <linearGradient id={outerGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={tier.outerColors[0]} />
            <stop offset="52%" stopColor={tier.outerColors[1]} />
            <stop offset="100%" stopColor={tier.outerColors[2]} />
          </linearGradient>
          <linearGradient id={innerGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={tier.innerColors[0]} />
            <stop offset="100%" stopColor={tier.innerColors[1]} />
          </linearGradient>
          <radialGradient id={haloGradId} cx="50%" cy="55%" r="50%">
            <stop offset="0%" stopColor={tier.outerColors[1]} stopOpacity="0.65" />
            <stop offset="100%" stopColor={tier.outerColors[2]} stopOpacity="0" />
          </radialGradient>
        </defs>

        {tier.hasHalo && (
          <circle
            cx="32"
            cy="36"
            r="27"
            fill={'url(#' + haloGradId + ')'}
            className="animate-halo-pulse"
          />
        )}

        {/* Animated Flame Body */}
        <g className="animate-flame-flicker">
          <path d={outerPath} fill={'url(#' + outerGradId + ')'} />
          <path
            d={innerPath}
            fill={'url(#' + innerGradId + ')'}
            className="animate-flame-inner"
            opacity="0.88"
          />
        </g>

        {/* Rising animated sparks for higher streaks */}
        {tier.sparks >= 1 && (
          <circle
            cx="17"
            cy="20"
            r="2.2"
            fill={tier.outerColors[0]}
            className="animate-ember-1"
          />
        )}
        {tier.sparks >= 2 && (
          <circle
            cx="47"
            cy="18"
            r="2"
            fill={tier.outerColors[0]}
            className="animate-ember-2"
          />
        )}
        {tier.sparks >= 3 && (
          <circle
            cx="32"
            cy="10"
            r="2.4"
            fill="#ffffff"
            className="animate-ember-3"
          />
        )}

        {/* Streak Days Number Inside the Flame */}
        <text
          x="32"
          y="43"
          textAnchor="middle"
          dominantBaseline="central"
          fill="#ffffff"
          fontSize={fontSize}
          fontWeight="900"
          fontFamily="inherit"
          style={{
            paintOrder: 'stroke',
            stroke: 'rgba(15, 23, 42, 0.92)',
            strokeWidth: '4.5px',
            strokeLinejoin: 'round',
          }}
        >
          {streak}
        </text>
      </svg>
    </span>
  );
}

