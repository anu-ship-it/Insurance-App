import React from 'react';
import { Calendar, Trash2, X } from 'lucide-react';
import { Policy } from '../types';
import { formatDateShort } from '../utils/format';

export interface CalendarConfirmRequest {
  mode: 'sync' | 'delete';
  policies: Policy[];
}

interface CalendarConfirmModalProps {
  request: CalendarConfirmRequest | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const CalendarConfirmModal: React.FC<CalendarConfirmModalProps> = ({
  request,
  busy,
  onCancel,
  onConfirm,
}) => {
  if (!request) return null;

  const isDelete = request.mode === 'delete';
  const count = request.policies.length;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#101828]/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cal-confirm-title"
    >
      <div className="bg-white border border-[#E4E7EC] rounded-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isDelete ? (
              <Trash2 className="w-4 h-4 text-[#B42318]" />
            ) : (
              <Calendar className="w-4 h-4 text-[#1B4D6E]" />
            )}
            <h2 id="cal-confirm-title" className="text-base font-semibold text-[#101828]">
              {isDelete
                ? `Remove ${count} reminder event${count === 1 ? '' : 's'} from Google Calendar?`
                : `Add or update ${count} event${count === 1 ? '' : 's'} in Google Calendar?`}
            </h2>
          </div>
          <button
            onClick={onCancel}
            disabled={busy}
            aria-label="Close dialog"
            className="text-[#667085] hover:text-[#101828] p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-[#475467]">
            {isDelete
              ? 'This will delete the following renewal reminder event(s) from your primary Google Calendar. Your policy records in PolicyDesk will stay intact.'
              : 'This will create or update all-day renewal reminder event(s) on your primary Google Calendar with your configured reminder alerts (existing synced events are updated in place, never duplicated).'}
          </p>

          <div className="bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg divide-y divide-[#E4E7EC] max-h-56 overflow-y-auto">
            {request.policies.map((p) => (
              <div key={p.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-[#101828] truncate">
                    {p.insurer} — {p.plan}
                  </div>
                  <div className="text-[#667085]">
                    {p.calendarEventId && !isDelete ? 'Will update existing event' : isDelete ? 'Will delete event' : 'Will create new event'}
                  </div>
                </div>
                <span className="font-mono text-[#344054] shrink-0">
                  {formatDateShort(p.dueDate)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#475467] hover:bg-[#F2F4F7] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy}
              className={`px-4 py-2 text-sm font-medium rounded-lg text-white transition-colors disabled:opacity-60 cursor-pointer ${
                isDelete
                  ? 'bg-[#B42318] hover:bg-[#912018]'
                  : 'bg-[#1B4D6E] hover:bg-[#153C57]'
              }`}
            >
              {busy
                ? isDelete
                  ? 'Removing...'
                  : 'Syncing...'
                : isDelete
                ? 'Confirm delete'
                : 'Confirm & sync'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
