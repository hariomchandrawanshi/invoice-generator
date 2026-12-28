import { AlertCircle, CheckCircle2, Clock, FileText } from 'lucide-react';
import type { EffectiveInvoiceStatus } from '../types/invoice';

interface StatusLabelProps {
  status: EffectiveInvoiceStatus;
  daysOverdue?: number;
}

const CONFIG: Record<
  EffectiveInvoiceStatus,
  { label: string; colorClass: string; Icon: typeof CheckCircle2 }
> = {
  paid: {
    label: 'Paid',
    colorClass: 'text-[#15803D]',
    Icon: CheckCircle2,
  },
  pending: {
    label: 'Pending',
    colorClass: 'text-[#B45309]',
    Icon: Clock,
  },
  overdue: {
    label: 'Overdue',
    colorClass: 'text-[#B91C1C]',
    Icon: AlertCircle,
  },
  draft: {
    label: 'Draft',
    colorClass: 'text-[#4B5563]',
    Icon: FileText,
  },
};

/**
 * Clean unboxed status typography (zero pill clutter).
 * Always pairs color with explicit text label and semantic icon for accessibility.
 */
export function StatusLabel({ status, daysOverdue = 0 }: StatusLabelProps) {
  const { label, colorClass, Icon } = CONFIG[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap ${colorClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        {label}
        {status === 'overdue' && daysOverdue > 0 ? ` · ${daysOverdue}d` : ''}
      </span>
    </span>
  );
}
