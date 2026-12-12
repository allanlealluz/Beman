import { useId, type ReactNode } from 'react';
import { clamp } from '../lib/format';

interface ProgressRingProps {
  progress: number;
  size?: number;
  stroke?: number;
  tone?: 'focus' | 'break' | 'neutral';
  children?: ReactNode;
  label?: string;
}

export function ProgressRing({
  progress,
  size = 240,
  stroke = 10,
  tone = 'focus',
  children,
  label,
}: ProgressRingProps) {
  const gradientId = useId().replace(/:/g, '');
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const value = clamp(progress, 0, 1);

  return (
    <div
      className={`progress-ring progress-ring-${tone}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={label ?? `Progresso de ${Math.round(value * 100)}%`}
      >
        <defs>
          <linearGradient id={`ring-${gradientId}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--ring-start)" />
            <stop offset="100%" stopColor="var(--ring-end)" />
          </linearGradient>
        </defs>
        <circle
          className="ring-track"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
        />
        <circle
          className="ring-value"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          stroke={`url(#ring-${gradientId})`}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - value)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring-content">{children}</div>
    </div>
  );
}
