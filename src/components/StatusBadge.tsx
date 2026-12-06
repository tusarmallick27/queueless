import {
  BellRing,
  CheckCircle2,
  Clock,
  Play,
  SkipForward,
  XCircle,
} from 'lucide-react';
import { TokenStatus } from '../types/queueless';

const STATUS_STYLES: Record<
  TokenStatus,
  { color: string; bg: string; border: string; icon: typeof Clock }
> = {
  Waiting: {
    color: 'text-[#007BFF] dark:text-[#00C9E8]',
    bg: 'bg-[#007BFF]/10 dark:bg-[#00C9E8]/10',
    border: 'border-[#007BFF]/25 dark:border-[#00C9E8]/25',
    icon: Clock,
  },
  Called: {
    color: 'text-amber-600 dark:text-amber-300',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
    icon: BellRing,
  },
  Serving: {
    color: 'text-[#17A2A8] dark:text-[#36D6B0]',
    bg: 'bg-[#36D6B0]/10',
    border: 'border-[#36D6B0]/30',
    icon: Play,
  },
  Completed: {
    color: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/25',
    icon: CheckCircle2,
  },
  Cancelled: {
    color: 'text-rose-600 dark:text-rose-400',
    bg: 'bg-rose-500/10',
    border: 'border-rose-500/25',
    icon: XCircle,
  },
  Skipped: {
    color: 'text-slate-600 dark:text-[#9BAEC2]',
    bg: 'bg-slate-500/10',
    border: 'border-slate-500/25',
    icon: SkipForward,
  },
};

export function StatusBadge({ status }: { status: TokenStatus }) {
  const cfg = STATUS_STYLES[status];
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border whitespace-nowrap shrink-0 ${cfg.color} ${cfg.bg} ${cfg.border}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
}
