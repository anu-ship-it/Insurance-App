import React, { useState } from 'react';
import {
  CheckCircle2,
  Mail,
  ShieldAlert,
  XCircle,
  Edit3,
} from 'lucide-react';
import { AppState, ReviewItem } from '../types';
import { formatDateShort, formatINR } from '../utils/format';
import { EMAIL_CATEGORY_LABELS, UI, t } from '../i18n';

interface ReviewViewProps {
  state: AppState;
  onResolveReview: (
    itemId: string,
    decision: 'confirmed' | 'rejected',
    overrideHolder?: string,
    overrideAmount?: number
  ) => void;
  onBulkConfirmHigh?: () => void;
}

export const ReviewView: React.FC<ReviewViewProps> = ({
  state,
  onResolveReview,
  onBulkConfirmHigh,
}) => {
  const { language, lockScreenPrivacy } = state;
  const [editingId, setEditingId] = useState<string | null>(null);
  const [holderDraft, setHolderDraft] = useState('');
  const [amountDraft, setAmountDraft] = useState('');
  const [filter, setFilter] = useState<'pending' | 'all'>('pending');

  if (state.role !== 'owner') {
    return (
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-10 text-center space-y-2 max-w-2xl mx-auto">
        <h1 className="text-lg font-semibold text-[#101828]">
          Review queue is restricted to the account owner
        </h1>
        <p className="text-sm text-[#475467]">
          Switch role to Account owner to inspect unverified mailbox extractions and confirm policy details.
        </p>
      </div>
    );
  }

  const loggedSecurityCount = state.reviewItems.filter((r) => r.status === 'ignored_logged').length;
  const visibleItems =
    filter === 'pending'
      ? state.reviewItems.filter((r) => r.status === 'pending')
      : state.reviewItems;

  const pendingCount = state.reviewItems.filter((r) => r.status === 'pending').length;
  const highConfSafeCount = state.reviewItems.filter(
    (r) =>
      r.status === 'pending' &&
      r.confidence === 'high' &&
      (r.kind === 'new_extraction' || r.kind === 'forwarded_parent')
  ).length;

  const startEdit = (item: ReviewItem) => {
    setEditingId(item.id);
    setHolderDraft(item.holderDetected);
    setAmountDraft(item.amount ? String(item.amount) : '');
  };

  const commitEditConfirm = (item: ReviewItem) => {
    onResolveReview(
      item.id,
      'confirmed',
      holderDraft.trim() || item.holderDetected,
      amountDraft ? Number(amountDraft) : item.amount
    );
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#101828]">
            {t(UI.reviewTitle, language)}
          </h1>
          <p className="text-sm text-[#475467] mt-1">
            Nothing enters the planner until it is checked beside the source email. {pendingCount} pending confirmation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          {filter === 'pending' && highConfSafeCount > 0 && onBulkConfirmHigh && (
            <button
              type="button"
              onClick={onBulkConfirmHigh}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {t(UI.bulkConfirmHigh, language)} ({highConfSafeCount})
            </button>
          )}
          <div className="inline-flex items-center p-1 bg-[#E4E7EC]/60 rounded-lg">
            <button
              onClick={() => setFilter('pending')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                filter === 'pending' ? 'bg-white text-[#101828] shadow-xs' : 'text-[#475467]'
              }`}
            >
              Needs review ({pendingCount})
            </button>
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                filter === 'all' ? 'bg-white text-[#101828] shadow-xs' : 'text-[#475467]'
              }`}
            >
              All items ({state.reviewItems.length})
            </button>
          </div>
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-10 text-center space-y-3">
          <CheckCircle2 className="w-8 h-8 text-[#067647] mx-auto" />
          <p className="text-sm font-semibold text-[#101828]">All review items handled</p>
          <p className="text-xs text-[#667085]">
            {loggedSecurityCount > 0
              ? `${loggedSecurityCount} blocked security item${loggedSecurityCount === 1 ? '' : 's'} remain recorded under "All items".`
              : 'Switch to "All items" to inspect confirmed and rejected items.'}
          </p>
          {filter === 'pending' && state.reviewItems.length > 0 && (
            <button
              onClick={() => setFilter('all')}
              className="px-4 py-1.5 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] cursor-pointer"
            >
              View all items ({state.reviewItems.length})
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {visibleItems.map((item) => {
            const isSecurity = item.kind === 'prompt_injection';
            const isResolved = item.status === 'confirmed' || item.status === 'rejected';
            return (
              <article
                key={item.id}
                className={`bg-white border rounded-xl overflow-hidden ${
                  isSecurity ? 'border-[#FECDCA]' : 'border-[#E4E7EC]'
                }`}
              >
                <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#E4E7EC]">
                  {/* Left: Extracted judgment & honest rule */}
                  <div className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          isSecurity
                            ? 'text-[#B42318]'
                            : item.confidence === 'low'
                            ? 'text-[#B54708]'
                            : 'text-[#1B4D6E]'
                        }`}
                      >
                        {isSecurity
                          ? 'Security check · Ignored & logged'
                          : `Confidence: ${item.confidence} · ${item.insurer}`}
                      </span>
                      {isResolved && (
                        <span
                          className={`font-semibold ${
                            item.status === 'confirmed' ? 'text-[#067647]' : 'text-[#667085]'
                          }`}
                        >
                          {item.status === 'confirmed' ? 'Confirmed' : 'Rejected'}
                        </span>
                      )}
                    </div>

                    <h2 className="text-base font-semibold text-[#101828]">
                      {item.title}
                    </h2>
                    <p className="text-sm text-[#475467] leading-relaxed">
                      {item.whyFlagged}
                    </p>

                    <div className="bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg p-3 text-xs space-y-1">
                      <div className="font-semibold text-[#101828]">
                        Proposed action: {item.proposedAction}
                      </div>
                      <div className="text-[#475467]">{item.honestRuleNote}</div>
                    </div>

                    {editingId === item.id ? (
                      <div className="space-y-3 pt-1">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="block text-xs text-[#475467]">
                            Owner / Holder
                            <input
                              type="text"
                              value={holderDraft}
                              onChange={(e) => setHolderDraft(e.target.value)}
                              className="mt-1 w-full px-3 py-2 text-sm text-[#101828] border border-[#D0D5DD] rounded-lg"
                            />
                          </label>
                          <label className="block text-xs text-[#475467]">
                            Amount (INR)
                            <input
                              type="number"
                              value={amountDraft}
                              onChange={(e) => setAmountDraft(e.target.value)}
                              className="mt-1 w-full px-3 py-2 text-sm font-mono text-[#101828] border border-[#D0D5DD] rounded-lg"
                            />
                          </label>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => commitEditConfirm(item)}
                            className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] cursor-pointer"
                          >
                            Save & confirm
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="px-4 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#475467] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                        <div>
                          <span className="text-[#667085]">Detected holder: </span>
                          <span className="font-medium text-[#101828]">{item.holderDetected}</span>
                        </div>
                        {item.amount !== undefined && (
                          <div>
                            <span className="text-[#667085]">Amount: </span>
                            <span className="font-mono font-medium text-[#101828]">
                              {formatINR(item.amount, lockScreenPrivacy)}
                            </span>
                          </div>
                        )}
                        {item.dueDate && (
                          <div>
                            <span className="text-[#667085]">Date: </span>
                            <span className="font-mono text-[#101828]">
                              {formatDateShort(item.dueDate)}
                              {item.isEstimate ? ' (Estimate)' : ''}
                            </span>
                          </div>
                        )}
                        {item.policyNumber && (
                          <div>
                            <span className="text-[#667085]">Number: </span>
                            <span className="font-mono text-[#101828]">{item.policyNumber}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Action buttons */}
                    {!isResolved && !isSecurity && editingId !== item.id && (
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <button
                          onClick={() => onResolveReview(item.id, 'confirmed')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {t(UI.confirm, language)}
                        </button>
                        <button
                          onClick={() => startEdit(item)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          {t(UI.edit, language)}
                        </button>
                        <button
                          onClick={() => onResolveReview(item.id, 'rejected')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#B42318] hover:bg-[#FEF3F2] transition-colors cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          {t(UI.reject, language)}
                        </button>
                      </div>
                    )}
                    {isSecurity && (
                      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B42318] pt-1">
                        <ShieldAlert className="w-4 h-4" />
                        No policy changed. Recorded in Audit Log under Mailboxes & privacy.
                      </div>
                    )}
                  </div>

                  {/* Right: Source Email Evidence */}
                  <div className="p-5 bg-[#F7F8FA]/60 space-y-2.5">
                    <div className="flex items-center justify-between text-xs text-[#667085]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#344054]">
                        <Mail className="w-3.5 h-3.5" />
                        Source email
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="font-mono">{formatDateShort(item.sourceEmail.date)}</span>
                        {item.sourceEmail.gmailUrl && (
                          <a
                            href={item.sourceEmail.gmailUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-[#1B4D6E] hover:underline whitespace-nowrap"
                          >
                            Open in Gmail
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-[#101828]">
                      {item.sourceEmail.subject}
                    </div>
                    <div className="text-xs text-[#667085] space-y-0.5">
                      <div>From: <span className="text-[#344054]">{item.sourceEmail.from}</span></div>
                      <div>Mailbox: <span className="text-[#344054]">{item.sourceEmail.mailboxAddress}</span></div>
                      <div>
                        Sorted as:{' '}
                        <span className="font-medium text-[#1B4D6E]">
                          {t(
                            EMAIL_CATEGORY_LABELS[item.sourceEmail.category] || {
                              en: item.sourceEmail.category,
                              hi: item.sourceEmail.category,
                            },
                            language
                          )}
                        </span>
                      </div>
                    </div>
                    <div className="bg-white border border-[#E4E7EC] rounded-lg p-3.5 text-xs text-[#344054] leading-relaxed">
                      {item.sourceEmail.snippet}
                    </div>
                    {item.sourceEmail.injectionFlag && (
                      <div className="text-xs text-[#B42318] font-medium">
                        Security flag: {item.sourceEmail.injectionFlag}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
