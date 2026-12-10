import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileEdit,
  Send,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { STATUS_META, type ProgramStatus } from '../shared/planning.ts';

interface StatusTextProps {
  status: ProgramStatus;
  compact?: boolean;
}

const TONE_CLASS: Record<string, string> = {
  neutral: 'text-slate-600',
  blue: 'text-[#1e408a]',
  teal: 'text-[#0f766e]',
  amber: 'text-amber-700',
  green: 'text-emerald-700',
  red: 'text-red-700',
};

export const StatusText: React.FC<StatusTextProps> = ({ status, compact = false }) => {
  const meta = STATUS_META[status] || STATUS_META.Draft;
  const Icon =
    status === 'Approved'
      ? CheckCircle2
      : status === 'Rejected'
        ? XCircle
        : status === 'Revision'
          ? AlertTriangle
          : status === 'Finance_Review'
            ? ShieldAlert
            : status === 'Finance_Revised'
              ? Clock
              : status === 'Submitted'
                ? Send
                : FileEdit;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[12.5px] font-semibold whitespace-nowrap ${TONE_CLASS[meta.tone]}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </span>
  );
};
