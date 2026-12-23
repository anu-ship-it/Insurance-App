import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Download,
  Plus,
  Search,
} from 'lucide-react';
import { AppState, Policy, PolicyStatus } from '../types';
import {
  daysUntil,
  exportPlannerCsv,
  exportPlannerIcs,
  formatDateShort,
  formatINR,
  formatMonthYear,
} from '../utils/format';
import { STATUS_LABELS, UI, t } from '../i18n';
import { StatusText } from './StatusText';

interface PlannerViewProps {
  state: AppState;
  visiblePolicies: Policy[];
  onSelectPolicy: (policy: Policy) => void;
  onToggleEstimates: (include: boolean) => void;
  onMarkRenewed: (policyId: string) => void;
  onOpenAddPolicy: () => void;
  onLogExport: (kind: string) => void;
  onRequestCalendarSync: (policies: Policy[]) => void;
  hasMorePolicies?: boolean;
  loadingMorePolicies?: boolean;
  onLoadMorePolicies?: () => void;
}

export const PlannerView: React.FC<PlannerViewProps> = ({
  state,
  visiblePolicies,
  onSelectPolicy,
  onToggleEstimates,
  onMarkRenewed,
  onOpenAddPolicy,
  onLogExport,
  onRequestCalendarSync,
  hasMorePolicies,
  loadingMorePolicies,
  onLoadMorePolicies,
}) => {
  const { language, lockScreenPrivacy, includeEstimatesInTotal } = state;
  const [groupMode, setGroupMode] = useState<'date' | 'month'>('date');
  const [statusFilter, setStatusFilter] = useState<'all' | PolicyStatus>('all');
  const [memberFilter, setMemberFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    return visiblePolicies
      .filter((p) => (statusFilter === 'all' ? true : p.status === statusFilter))
      .filter((p) =>
        memberFilter === 'all'
          ? true
          : p.coveredMemberIds.includes(memberFilter) || p.holderId === memberFilter
      )
      .filter((p) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          p.insurer.toLowerCase().includes(q) ||
          p.plan.toLowerCase().includes(q) ||
          p.policyNumber.toLowerCase().includes(q) ||
          p.holderName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [visiblePolicies, statusFilter, memberFilter, searchQuery]);

  // 12-month totals by month and by family member (P3)
  const upcoming12m = useMemo(() => {
    return visiblePolicies.filter((p) => {
      if (p.status === 'cancelled' || p.status === 'no_renewal_needed') return false;
      const d = daysUntil(p.dueDate);
      if (d < -60 || d > 365) return false;
      return includeEstimatesInTotal || !p.isEstimate;
    });
  }, [visiblePolicies, includeEstimatesInTotal]);

  const totalsByMonth = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of upcoming12m) {
      const key = formatMonthYear(p.dueDate);
      map.set(key, (map.get(key) || 0) + p.premium);
    }
    return Array.from(map.entries());
  }, [upcoming12m]);

  const totalsByHolder = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of upcoming12m) {
      map.set(p.holderName, (map.get(p.holderName) || 0) + p.premium);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [upcoming12m]);

  const grandTotal = upcoming12m.reduce((s, p) => s + p.premium, 0);
  const maxMonthAmount = Math.max(1, ...totalsByMonth.map(([, a]) => a));
  const maxHolderAmount = Math.max(1, ...totalsByHolder.map(([, a]) => a));

  const groupedByMonth = useMemo(() => {
    const map = new Map<string, Policy[]>();
    for (const p of filtered) {
      const key = formatMonthYear(p.dueDate);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(p);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const handleExportCsv = () => {
    exportPlannerCsv(filtered);
    onLogExport('CSV/Excel planner');
  };

  const handleExportIcs = () => {
    exportPlannerIcs(filtered);
    onLogExport('Calendar (.ics) due dates');
  };

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#101828]">
            {t(UI.plannerTitle, language)}
          </h1>
          <p className="text-sm text-[#475467] mt-1">
            {t(UI.plannerSubtitle, language)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {t(UI.exportExcel, language)}
          </button>
          <button
            onClick={handleExportIcs}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" />
            {t(UI.exportCalendar, language)}
          </button>
          <button
            onClick={() =>
              onRequestCalendarSync(
                filtered.filter(
                  (p) => p.status !== 'cancelled' && p.status !== 'no_renewal_needed'
                )
              )
            }
            disabled={
              filtered.filter(
                (p) => p.status !== 'cancelled' && p.status !== 'no_renewal_needed'
              ).length === 0
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#1B4D6E]/40 bg-[#EEF4F8] text-[#1B4D6E] hover:bg-[#E0ECF4] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" />
            Sync Google Calendar
          </button>
          <button
            onClick={onOpenAddPolicy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {t(UI.addPolicy, language)}
          </button>
        </div>
      </div>

      {/* Totals Breakdown Card (P3) */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs text-[#667085]">
              Next 12 months renewal total
            </div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#101828] mt-0.5">
              {formatINR(grandTotal, lockScreenPrivacy)}
            </div>
          </div>
          <label className="inline-flex items-center gap-2.5 text-sm text-[#344054] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeEstimatesInTotal}
              onChange={(e) => onToggleEstimates(e.target.checked)}
              className="w-4 h-4 rounded border-[#D0D5DD] text-[#1B4D6E] focus:ring-[#1B4D6E]"
            />
            <span>{t(UI.includeEstimates, language)}</span>
          </label>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#E4E7EC]">
          <div>
            <div className="text-xs font-semibold text-[#475467] mb-2.5">
              By month
            </div>
            <div className="space-y-2.5">
              {totalsByMonth.length === 0 ? (
                <div className="text-xs text-[#667085]">No confirmed renewals in window.</div>
              ) : (
                totalsByMonth.map(([month, amount]) => {
                  const pct = Math.max(4, Math.round((amount / maxMonthAmount) * 100));
                  return (
                    <div key={month} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-[#344054]">{month}</span>
                        <span className="font-mono tabular-nums font-medium text-[#101828]">
                          {formatINR(amount, lockScreenPrivacy)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-[#EEF4F8] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1B4D6E] rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-[#475467] mb-2.5">
              By holder / family member
            </div>
            <div className="space-y-2.5">
              {totalsByHolder.length === 0 ? (
                <div className="text-xs text-[#667085]">No confirmed renewals in window.</div>
              ) : (
                totalsByHolder.map(([holder, amount]) => {
                  const pct = Math.max(4, Math.round((amount / maxHolderAmount) * 100));
                  return (
                    <div key={holder} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-[#344054] truncate pr-3">{holder}</span>
                        <span className="font-mono tabular-nums font-medium text-[#101828] shrink-0">
                          {formatINR(amount, lockScreenPrivacy)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-[#EEF4F8] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1B4D6E] rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-[#667085] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search insurer, plan, number..."
              className="pl-9 pr-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg w-60 focus:outline-none focus:ring-2 focus:ring-[#1B4D6E]/25 focus:border-[#1B4D6E]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | PolicyStatus)}
            aria-label="Filter by status"
            className="px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B4D6E]/25"
          >
            <option value="all">All statuses</option>
            {(Object.keys(STATUS_LABELS) as PolicyStatus[]).map((st) => (
              <option key={st} value={st}>
                {t(STATUS_LABELS[st], language)}
              </option>
            ))}
          </select>
          {state.role === 'owner' && (
            <select
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              aria-label="Filter by member"
              className="px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B4D6E]/25"
            >
              <option value="all">All family & staff</option>
              {state.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.relationship})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="inline-flex items-center p-1 bg-[#E4E7EC]/60 rounded-lg self-start">
          <button
            onClick={() => setGroupMode('date')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              groupMode === 'date'
                ? 'bg-white text-[#101828] shadow-xs'
                : 'text-[#475467] hover:text-[#101828]'
            }`}
          >
            By due date
          </button>
          <button
            onClick={() => setGroupMode('month')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              groupMode === 'month'
                ? 'bg-white text-[#101828] shadow-xs'
                : 'text-[#475467] hover:text-[#101828]'
            }`}
          >
            By month
          </button>
        </div>
      </div>

      {/* Policies List / Table */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-10 text-center text-sm text-[#475467]">
          No policies match the current filters.
        </div>
      ) : groupMode === 'date' ? (
        <>
          {/* Mobile card list */}
          <div className="md:hidden bg-white border border-[#E4E7EC] rounded-xl divide-y divide-[#E4E7EC]">
            {filtered.map((p) => {
              const d = daysUntil(p.dueDate);
              const canRenew =
                p.status === 'due_soon' ||
                p.status === 'looks_lapsed' ||
                p.status === 'active';
              return (
                <div key={p.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      onClick={() => onSelectPolicy(p)}
                      className="text-left min-w-0 cursor-pointer"
                    >
                      <div className="text-sm font-semibold text-[#101828]">
                        {p.insurer} — {p.plan}
                      </div>
                      <div className="text-xs text-[#667085] mt-0.5">
                        {p.holderName}
                        {p.mergedCount > 1 ? ` · Merged (${p.mergedCount})` : ''}
                        {p.subType === 'third_party' ? ' · Split TP' : ''}
                        {p.subType === 'own_damage' ? ' · Split OD' : ''}
                      </div>
                    </button>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-semibold font-mono tabular-nums text-[#101828]">
                        {formatINR(p.premium, lockScreenPrivacy)}
                      </div>
                      <StatusText status={p.status} language={language} compact />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-[#475467]">
                      <span className="font-mono tabular-nums">{formatDateShort(p.dueDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono tabular-nums ${
                          p.status === 'cancelled' || p.status === 'no_renewal_needed'
                            ? 'text-[#667085]'
                            : d < 0
                            ? 'text-[#B42318] font-medium'
                            : d <= 30
                            ? 'text-[#B54708] font-medium'
                            : 'text-[#475467]'
                        }`}
                      >
                        {p.status === 'cancelled' || p.status === 'no_renewal_needed'
                          ? 'Closed'
                          : d < 0
                          ? `${Math.abs(d)}d past`
                          : `${d}d left`}
                      </span>
                      {p.isEstimate && <span className="text-[#B54708]">· Est.</span>}
                    </div>
                    {canRenew ? (
                      <button
                        onClick={() => onMarkRenewed(p.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#ECFDF3] hover:text-[#067647] cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {t(UI.markRenewed, language)}
                      </button>
                    ) : (
                      <button
                        onClick={() => onSelectPolicy(p)}
                        className="font-medium text-[#1B4D6E] cursor-pointer"
                      >
                        View record
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block bg-white border border-[#E4E7EC] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-[#E4E7EC] text-xs font-semibold text-[#475467] bg-[#F7F8FA]">
                  <th className="py-3 px-4">Policy & holder</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Due date</th>
                  <th className="py-3 px-4 text-right">Days</th>
                  <th className="py-3 px-4 text-right">Premium</th>
                  <th className="py-3 px-4">Reminders</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {filtered.map((p) => {
                  const d = daysUntil(p.dueDate);
                  const canRenew =
                    p.status === 'due_soon' ||
                    p.status === 'looks_lapsed' ||
                    p.status === 'active';
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-[#F7F8FA] transition-colors text-sm"
                    >
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => onSelectPolicy(p)}
                          className="text-left group cursor-pointer"
                        >
                          <div className="font-semibold text-[#101828] group-hover:text-[#1B4D6E]">
                            {p.insurer} — {p.plan}
                          </div>
                          <div className="text-xs text-[#667085] mt-0.5">
                            {p.holderName}
                            {p.forwardedBy ? ' · Forwarded' : ''}
                            {p.mergedCount > 1 ? ` · Merged (${p.mergedCount})` : ''}
                            {p.subType === 'third_party' ? ' · Split TP' : ''}
                            {p.subType === 'own_damage' ? ' · Split OD' : ''}
                          </div>
                          {p.status === 'looks_lapsed' && p.ncbDeadlineDate && (
                            <div className="text-xs text-[#B42318] mt-1">
                              Grace ended · {p.ncbPercent}% NCB deadline: {formatDateShort(p.ncbDeadlineDate)}
                            </div>
                          )}
                        </button>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText status={p.status} language={language} compact />
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[#344054]">
                        <div>{formatDateShort(p.dueDate)}</div>
                        {p.isEstimate && (
                          <div className="text-xs font-sans text-[#B54708]">
                            Estimate (no start date)
                          </div>
                        )}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono tabular-nums font-medium ${
                          p.status === 'cancelled' || p.status === 'no_renewal_needed'
                            ? 'text-[#667085]'
                            : d < 0
                            ? 'text-[#B42318]'
                            : d <= 30
                            ? 'text-[#B54708]'
                            : 'text-[#344054]'
                        }`}
                      >
                        {p.status === 'cancelled' || p.status === 'no_renewal_needed'
                          ? '—'
                          : d < 0
                          ? `${Math.abs(d)}d past`
                          : `${d}d`}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-[#101828]">
                        {formatINR(p.premium, lockScreenPrivacy)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#475467]">
                        <div>
                          {p.reminders.stoppedAfterPayment
                            ? 'Stopped (paid/closed)'
                            : p.reminders.daysBefore.length > 0
                            ? `${p.reminders.daysBefore.join('/')}d before`
                            : 'Off'}
                        </div>
                        {p.calendarEventLink && (
                          <a
                            href={p.calendarEventLink}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#1B4D6E] font-medium hover:underline inline-block mt-0.5 whitespace-nowrap"
                          >
                            In Google Calendar
                          </a>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {canRenew ? (
                          <button
                            onClick={() => onMarkRenewed(p.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#ECFDF3] hover:text-[#067647] hover:border-[#ABEFC6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {t(UI.markRenewed, language)}
                          </button>
                        ) : (
                          <button
                            onClick={() => onSelectPolicy(p)}
                            className="text-xs font-medium text-[#1B4D6E] hover:underline whitespace-nowrap cursor-pointer"
                          >
                            View record
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="space-y-5">
          {groupedByMonth.map(([month, list]) => (
            <div key={month} className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
              <div className="px-5 py-3 bg-[#F7F8FA] border-b border-[#E4E7EC] flex items-center justify-between text-xs font-semibold text-[#344054]">
                <span>{month}</span>
                <span className="font-mono tabular-nums">
                  {formatINR(
                    list.reduce((s, p) => s + p.premium, 0),
                    lockScreenPrivacy
                  )}
                </span>
              </div>
              <div className="divide-y divide-[#E4E7EC]">
                {list.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onSelectPolicy(p)}
                    className="w-full px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left hover:bg-[#F7F8FA] transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#101828]">
                        {p.insurer} — {p.plan}
                      </div>
                      <div className="text-xs text-[#667085] mt-0.5">
                        {p.holderName} · Due {formatDateShort(p.dueDate)}
                        {p.isEstimate ? ' · Estimate' : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <StatusText status={p.status} language={language} compact />
                      <span className="font-mono tabular-nums text-sm font-semibold text-[#101828]">
                        {formatINR(p.premium, lockScreenPrivacy)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {hasMorePolicies && onLoadMorePolicies && (
        <div className="flex justify-center pt-2">
          <button
            onClick={onLoadMorePolicies}
            disabled={loadingMorePolicies}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] disabled:opacity-60 cursor-pointer"
          >
            {loadingMorePolicies ? 'Loading more policies...' : 'Load more policies'}
          </button>
        </div>
      )}

      {/* Honest "What was searched" disclosure footer */}
      <footer className="bg-[#F2F4F7] border border-[#E4E7EC] rounded-xl px-5 py-4 text-xs text-[#475467] space-y-1">
        <div className="font-semibold text-[#101828]">
          {t(UI.whatWasSearched, language)}
        </div>
        <p>
          {state.mailboxes.length > 0
            ? state.mailboxes
                .map(
                  (m) =>
                    `${m.address} (${m.emailsScanned.toLocaleString('en-IN')} emails checked, ${m.periodStart} – ${m.periodEnd})`
                )
                .join(' · ')
            : 'No mailbox scanned yet — showing manually added policies only.'}
        </p>
        <p className="text-[#667085]">{t(UI.neverFullList, language)}</p>
      </footer>
    </div>
  );
};
