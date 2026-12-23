import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  MinusCircle,
  XCircle,
} from 'lucide-react';
import { Language, PolicyStatus } from '../types';
import { STATUS_LABELS, t } from '../i18n';

interface StatusTextProps {
  status: PolicyStatus;
  language: Language;
  compact?: boolean;
}

export const StatusText: React.FC<StatusTextProps> = ({
  status,
  language,
  compact = false,
}) => {
  const config: Record<
    PolicyStatus,
    { color: string; Icon: React.FC<{ className?: string }> }
  > = {
    looks_lapsed: { color: 'text-[#B42318]', Icon: AlertTriangle },
    due_soon: { color: 'text-[#B54708]', Icon: Clock },
    active: { color: 'text-[#067647]', Icon: CheckCircle2 },
    to_confirm: { color: 'text-[#B54708]', Icon: HelpCircle },
    no_renewal_needed: { color: 'text-[#667085]', Icon: MinusCircle },
    cancelled: { color: 'text-[#667085]', Icon: XCircle },
  };

  const { color, Icon } = config[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${
        compact ? 'text-xs' : 'text-sm'
      } ${color}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{t(STATUS_LABELS[status], language)}</span>
    </span>
  );
};
