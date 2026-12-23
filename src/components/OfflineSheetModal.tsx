import React from 'react';
import { Phone, Printer, X } from 'lucide-react';
import { Policy } from '../types';
import { formatDateShort, formatINRCompact, maskPolicyNumber } from '../utils/format';

interface OfflineSheetModalProps {
  open: boolean;
  policies: Policy[];
  lockScreenPrivacy: boolean;
  onClose: () => void;
}

export const OfflineSheetModal: React.FC<OfflineSheetModalProps> = ({
  open,
  policies,
  lockScreenPrivacy,
  onClose,
}) => {
  if (!open) return null;

  const active = policies.filter(
    (p) => p.status !== 'cancelled' && p.status !== 'no_renewal_needed'
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-[#101828]/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="offline-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#E4E7EC] rounded-xl w-full max-w-2xl max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between gap-4">
          <div>
            <h2 id="offline-title" className="text-base font-semibold text-[#101828]">
              Offline emergency sheet
            </h2>
            <p className="text-xs text-[#667085]">
              Cached locally so saved policy numbers and emergency helplines stay reachable without internet.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close emergency sheet"
              className="text-[#667085] hover:text-[#101828] p-1 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="divide-y divide-[#E4E7EC]">
          {active.map((p) => (
            <div key={p.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-[#101828]">
                  {p.insurer} — {p.plan}{' '}
                  <span className="text-xs font-normal text-[#667085] capitalize">
                    · {p.type}
                  </span>
                </div>
                <div className="text-xs text-[#475467] mt-0.5 font-mono">
                  Policy: {maskPolicyNumber(p.policyNumber, lockScreenPrivacy)} · Cover {formatINRCompact(p.coverAmount)}
                </div>
                <div className="text-xs text-[#667085]">
                  Holder: {p.holderName} · Valid until {formatDateShort(p.endDate)}
                  {p.gracePeriodDays !== undefined ? ` · Grace: ${p.gracePeriodDays}d` : ''}
                </div>
              </div>
              <a
                href={`tel:${p.emergencyPhone}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-medium rounded-lg border border-[#D0D5DD] bg-[#F7F8FA] text-[#101828] hover:bg-[#EEF4F8] shrink-0"
              >
                <Phone className="w-3.5 h-3.5" />
                {p.emergencyPhone}
              </a>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
