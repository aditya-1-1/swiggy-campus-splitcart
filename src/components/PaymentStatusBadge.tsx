import React from 'react';
import {
  CheckCircle2,
  Clock,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { PaymentStatus } from '../types/splitcart';
import { PAYMENT_STATUS_LABELS } from '../utils/calculations';

interface PaymentStatusBadgeProps {
  status: PaymentStatus;
  compact?: boolean;
}

export const PaymentStatusBadge: React.FC<PaymentStatusBadgeProps> = ({
  status,
  compact = false,
}) => {
  const label = PAYMENT_STATUS_LABELS[status];
  const sizeClass = compact
    ? 'px-2 py-0.5 text-[10px] gap-1'
    : 'px-2.5 py-1 text-[11px] gap-1.5';

  switch (status) {
    case 'awaiting_authorisation':
      return (
        <span
          className={`inline-flex items-center rounded-full font-bold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap ${sizeClass}`}
        >
          <Clock className="w-3 h-3 shrink-0" />
          {label}
        </span>
      );
    case 'authorised':
      return (
        <span
          className={`inline-flex items-center rounded-full font-bold bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap ${sizeClass}`}
        >
          <ShieldCheck className="w-3 h-3 shrink-0" />
          {label}
        </span>
      );
    case 'payment_failed':
      return (
        <span
          className={`inline-flex items-center rounded-full font-bold bg-red-50 text-red-700 border border-red-200 whitespace-nowrap ${sizeClass}`}
        >
          <XCircle className="w-3 h-3 shrink-0" />
          {label}
        </span>
      );
    case 'captured':
      return (
        <span
          className={`inline-flex items-center rounded-full font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap ${sizeClass}`}
        >
          <CheckCircle2 className="w-3 h-3 shrink-0" />
          {label}
        </span>
      );
    case 'released':
      return (
        <span
          className={`inline-flex items-center rounded-full font-bold bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap ${sizeClass}`}
        >
          <RotateCcw className="w-3 h-3 shrink-0" />
          {label}
        </span>
      );
  }
};
