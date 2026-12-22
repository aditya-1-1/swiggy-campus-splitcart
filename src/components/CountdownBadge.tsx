import React from 'react';
import { Clock } from 'lucide-react';
import { formatCountdown } from '../utils/calculations';

interface CountdownBadgeProps {
  expiresAt: number;
  now: number;
  isClosed?: boolean;
  compact?: boolean;
}

export const CountdownBadge: React.FC<CountdownBadgeProps> = ({
  expiresAt,
  now,
  isClosed = false,
  compact = false,
}) => {
  if (isClosed) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
        <Clock className="w-3.5 h-3.5" />
        Order Placed
      </span>
    );
  }

  const { formatted, isExpired, isUrgent } = formatCountdown(expiresAt, now);

  if (isExpired) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
        <Clock className="w-3.5 h-3.5" />
        Window Ended
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold tabular-nums border ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${
        isUrgent
          ? 'bg-red-50 text-red-700 border-red-200 animate-pulse'
          : 'bg-orange-50 text-[#C85A00] border-orange-200'
      }`}
    >
      <Clock className="w-3.5 h-3.5 shrink-0" />
      <span>{formatted} left</span>
    </span>
  );
};
