import React from 'react';
import { CheckCircle2, Flame } from 'lucide-react';
import { calculateTargetProgress, formatINR } from '../utils/calculations';

interface ProgressMeterProps {
  currentTotal: number;
  targetAmount: number;
  compact?: boolean;
  labelSuffix?: string;
}

export const ProgressMeter: React.FC<ProgressMeterProps> = ({
  currentTotal,
  targetAmount,
  compact = false,
  labelSuffix = 'food-only target',
}) => {
  const { percentage, remaining, isReached } = calculateTargetProgress(
    currentTotal,
    targetAmount
  );

  return (
    <div className="w-full">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-baseline gap-1.5 flex-wrap">
          <span className={`${compact ? 'text-base' : 'text-lg'} font-extrabold text-[#1C1C1C]`}>
            {formatINR(currentTotal)}
          </span>
          <span className="text-xs font-medium text-[#686B78]">
            / {formatINR(targetAmount)} {labelSuffix}
          </span>
        </div>

        {isReached ? (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Target Reached
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#C85A00] bg-orange-50 px-2 py-0.5 rounded-full shrink-0">
            <Flame className="w-3.5 h-3.5 text-[#FC8019]" />
            {formatINR(remaining)} more food
          </span>
        )}
      </div>

      <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${
            isReached ? 'bg-emerald-500' : 'bg-[#FC8019]'
          }`}
          style={{ width: `${Math.max(percentage, currentTotal > 0 ? 6 : 0)}%` }}
        />
      </div>
    </div>
  );
};
