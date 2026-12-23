import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Inbox,
  Plus,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { AppState, Policy, RuleEvaluation, ScreenId } from '../types';
import {
  daysUntil,
  formatDateShort,
  formatINR,
  maskPolicyNumber,
} from '../utils/format';
import { countUnresolvedLegalGaps } from '../utils/ruleEngine';
import { LEVEL_LABELS, UI, t } from '../i18n';
import { isDemoMailbox } from '../data/demoData';
import { StatusText } from './StatusText';

interface HomeViewProps {
  state: AppState;
  visiblePolicies: Policy[];
  rules: RuleEvaluation[];
  pendingScanAddress: string | null;
  scanProgress: { mailboxId: string; checked: number; total: number } | null;
  gmailError: string | null;
  onStartVerifiedScan: () => void;
  onNavigate: (screen: ScreenId) => void;
  onSelectPolicy: (policy: Policy) => void;
  onOpenAddPolicy: () => void;
  onReconnectMailbox: (mailboxId: string) => void;
  onLoadDemoData?: () => void;
  isSeedingDemo?: boolean;
}

export const HomeView: React.FC<HomeViewProps> = ({
  state,
  visiblePolicies,
  rules,
  pendingScanAddress,
  scanProgress,
  gmailError,
  onStartVerifiedScan,
  onNavigate,
  onSelectPolicy,
  onOpenAddPolicy,
  onReconnectMailbox,
  onLoadDemoData,
  isSeedingDemo,
}) => {
  const { language, lockScreenPrivacy, includeEstimatesInTotal } = state;

  const disconnectedMailbox =
    state.role === 'owner'
      ? state.mailboxes.find((m) => m.status === 'disconnected')
      : undefined;

  const actionablePolicies = visiblePolicies
    .filter((p) => p.status !== 'cancelled' && p.status !== 'no_renewal_needed')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const lapsedPolicies = actionablePolicies.filter((p) => p.status === 'looks_lapsed');
  const nextDuePolicy =
    actionablePolicies.find((p) => p.status !== 'looks_lapsed') || actionablePolicies[0];
  const mostUrgentPolicy = lapsedPolicies[0] || nextDuePolicy;

  const legalGaps =
    state.role === 'helper'
      ? []
      : rules.filter((r) => r.level === 'legal' && r.result === 'missing' && !r.resolution);
  const legalGapCount = countUnresolvedLegalGaps(state.role === 'helper' ? [] : rules);

  const pendingReviews =
    state.role === 'owner'
      ? state.reviewItems.filter((r) => r.status === 'pending').length
      : 0;

  const next12mPolicies = actionablePolicies.filter((p) => {
    const d = daysUntil(p.dueDate);
    return d >= -60 && d <= 365;
  });
  const total12m = next12mPolicies
    .filter((p) => includeEstimatesInTotal || !p.isEstimate)
    .reduce((sum, p) => sum + p.premium, 0);
  const excludedEstimatesCount = next12mPolicies.filter(
    (p) => !includeEstimatesInTotal && p.isEstimate
  ).length;

  const healthPortingAlert = visiblePolicies.find(
    (p) => p.type === 'health' && daysUntil(p.dueDate) >= 40 && daysUntil(p.dueDate) <= 65
  );

  const coverageSummary = (['legal', 'important', 'consider'] as const).map((level) => {
    const group = rules.filter((r) => r.level === level && r.result !== 'not_applicable');
    const clear = group.filter((r) => r.result === 'present' || Boolean(r.resolution)).length;
    const open = group.length - clear;
    return { level, total: group.length, clear, open };
  });

  // If no confirmed policies yet, show clean real pre-scan / working / empty state
  if (visiblePolicies.length === 0) {
    const mb = state.mailboxes[0];
    return (
      <div className="space-y-6 max-w-3xl mx-auto">
        {gmailError && (
          <div className="bg-[#FEF3F2] border border-[#FDA29B] rounded-xl px-5 py-4 text-sm text-[#B42318]">
            {gmailError}
          </div>
        )}

        {scanProgress ? (
          <section className="bg-white border border-[#E4E7EC] rounded-xl p-8 space-y-4">
            <div className="flex items-center justify-between text-sm font-medium text-[#1B4D6E]">
              <span>Scanning Gmail (read-only)...</span>
              <span className="font-mono tabular-nums">
                {scanProgress.checked} / {scanProgress.total} emails checked
              </span>
            </div>
            <div className="w-full h-2.5 bg-[#F2F4F7] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#1B4D6E] transition-all duration-150"
                style={{
                  width: `${
                    scanProgress.total > 0
                      ? Math.min(100, Math.round((scanProgress.checked / scanProgress.total) * 100))
                      : 15
                  }%`,
                }}
              />
            </div>
            <p className="text-xs text-[#667085]">
              Checking the last 5 years for insurer emails, renewal notices, receipts, and cancellations. Unrelated mail is ignored.
            </p>
          </section>
        ) : pendingScanAddress ? (
          <section className="bg-white border border-[#1B4D6E]/35 rounded-xl p-8 space-y-5">
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#1B4D6E]">
                Step 1 · Verify mailbox before scanning
              </div>
              <h1 className="text-xl md:text-2xl font-semibold text-[#101828]">
                Connected to <span className="font-mono break-all">{pendingScanAddress}</span>
              </h1>
              <p className="text-sm text-[#475467] leading-relaxed">
                Confirm this is the right Gmail account before we start scanning the last 5 years for insurance policies with read-only access (<code className="font-mono">gmail.readonly</code>).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={onStartVerifiedScan}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Confirm address & start 5-year scan
              </button>
              <button
                onClick={onOpenAddPolicy}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {t(UI.addPolicy, language)}
              </button>
            </div>
          </section>
        ) : (
          <section className="bg-white border border-[#E4E7EC] rounded-xl py-14 px-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-[#EEF4F8] text-[#1B4D6E] flex items-center justify-center mx-auto">
              <Inbox className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-semibold text-[#101828]">
              {pendingReviews > 0
                ? `${pendingReviews} items found — ready for your review`
                : mb
                ? `No policies found in ${state.mailboxes.length} mailbox${state.mailboxes.length === 1 ? '' : 'es'} since ${mb.periodStart}`
                : 'No mailbox connected yet'}
            </h1>
            <p className="text-sm text-[#475467] max-w-md mx-auto">
              {pendingReviews > 0
                ? 'Nothing enters your planner until verified beside the source email. Open the Review queue to confirm, edit, or reject what was found.'
                : 'Add a policy manually, upload a PDF or photo, or scan/connect another Gmail account.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {pendingReviews > 0 ? (
                <button
                  onClick={() => onNavigate('review')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] cursor-pointer"
                >
                  Open review queue ({pendingReviews})
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={onOpenAddPolicy}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {t(UI.addPolicy, language)}
                </button>
              )}
              <button
                onClick={() => onNavigate('mailboxes')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] cursor-pointer"
              >
                {t(UI.connectMailbox, language)}
              </button>
              {onLoadDemoData && (
                <button
                  onClick={onLoadDemoData}
                  disabled={isSeedingDemo}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-[#1B4D6E]/40 bg-[#EEF4F8] text-[#1B4D6E] hover:bg-[#E0ECF4] disabled:opacity-60 cursor-pointer"
                >
                  {isSeedingDemo ? 'Loading demo data...' : 'Fill with demo data'}
                </button>
              )}
            </div>
          </section>
        )}

        {/* Honest "What was searched" disclosure */}
        {mb && (
          <div className="bg-[#F2F4F7] border border-[#E4E7EC] rounded-xl p-4 space-y-1 text-xs text-[#475467]">
            <div className="font-semibold text-[#101828]">{t(UI.whatWasSearched, language)}</div>
            <p>
              {state.mailboxes.map((m) => `${m.address} (${m.emailsScanned} emails checked)`).join(', ')} · Period: {mb.periodStart} – {mb.periodEnd}.
            </p>
            <p className="text-[#667085]">{t(UI.neverFullList, language)}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {gmailError && (
        <div className="bg-[#FEF3F2] border border-[#FDA29B] rounded-xl px-5 py-4 text-sm text-[#B42318]">
          {gmailError}
        </div>
      )}

      {scanProgress && (
        <div className="bg-[#EEF4F8] border border-[#1B4D6E]/30 rounded-xl px-5 py-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#1B4D6E]">
            <span>
              {isDemoMailbox(scanProgress.mailboxId)
                ? 'Syncing sample demo mailbox...'
                : 'Auto-fetching insurance emails from Gmail (read-only)...'}
            </span>
            <span className="font-mono tabular-nums">
              {scanProgress.checked} / {scanProgress.total} emails checked
            </span>
          </div>
          <div className="w-full h-2 bg-white rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1B4D6E] transition-all duration-150"
              style={{
                width: `${
                  scanProgress.total > 0
                    ? Math.min(100, Math.round((scanProgress.checked / scanProgress.total) * 100))
                    : 15
                }%`,
              }}
            />
          </div>
        </div>
      )}

      {!scanProgress && pendingScanAddress && (
        <div className="bg-white border border-[#1B4D6E]/35 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-[#101828]">
              Ready to auto-fetch emails from <span className="font-mono">{pendingScanAddress}</span>
            </p>
            <p className="text-xs text-[#475467]">
              Read-only access (<code className="font-mono">gmail.readonly</code>) checks the last 5 years for policies, renewals, receipts, and cancellations.
            </p>
          </div>
          <button
            onClick={onStartVerifiedScan}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Fetch emails now
          </button>
        </div>
      )}

      {/* Disconnected mailbox alert */}
      {disconnectedMailbox && (
        <div className="bg-[#FFFAEB] border border-[#FEC84B] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#B54708] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#101828]">
                {isDemoMailbox(disconnectedMailbox.id)
                  ? `Sample mailbox paused: ${disconnectedMailbox.address}`
                  : `Mailbox stopped syncing: ${disconnectedMailbox.address}`}
              </p>
              <p className="text-sm text-[#475467] mt-0.5">
                Stopped since {disconnectedMailbox.stoppedSince}.{' '}
                {isDemoMailbox(disconnectedMailbox.id)
                  ? 'Click reconnect to run a sample inbox sync and fetch the latest demo renewal updates.'
                  : 'New policy or payment emails in this inbox will not be checked until you reconnect.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => onReconnectMailbox(disconnectedMailbox.id)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-white border border-[#D0D5DD] text-[#101828] hover:bg-[#F2F4F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            {isDemoMailbox(disconnectedMailbox.id) ? 'Reconnect & sync demo' : t(UI.reconnect, language)}
          </button>
        </div>
      )}

      {/* Primary Focal Anchor: Most urgent item */}
      {mostUrgentPolicy && (
        <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 md:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#475467]">
              <StatusText status={mostUrgentPolicy.status} language={language} compact />
              <span aria-hidden="true">·</span>
              <span className="font-mono">
                {maskPolicyNumber(mostUrgentPolicy.policyNumber, lockScreenPrivacy)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{mostUrgentPolicy.holderName}</span>
            </div>
            <h1 className="text-2xl md:text-[28px] font-semibold tracking-tight text-[#101828] leading-tight">
              {mostUrgentPolicy.insurer} — {mostUrgentPolicy.plan}
            </h1>
            <p className="text-sm text-[#475467] leading-relaxed">
              {mostUrgentPolicy.status === 'looks_lapsed'
                ? `Due date passed ${Math.abs(daysUntil(mostUrgentPolicy.dueDate))} days ago (${formatDateShort(mostUrgentPolicy.dueDate)}).`
                : `Next renewal due in ${daysUntil(mostUrgentPolicy.dueDate)} days (${formatDateShort(mostUrgentPolicy.dueDate)}). Renew directly on the insurer's website and confirm once paid.`}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-4 shrink-0">
            <div className="lg:text-right">
              <div className="text-xs text-[#667085]">Renewal amount</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-[#101828]">
                {formatINR(mostUrgentPolicy.premium, lockScreenPrivacy)}
              </div>
            </div>
            <button
              onClick={() => onSelectPolicy(mostUrgentPolicy)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open policy
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* 4-column Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-[#E4E7EC] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E4E7EC]">
        <div className="p-5">
          <div className="text-xs font-medium text-[#667085] mb-1.5">
            {t(UI.nextDue, language)}
          </div>
          <div className="text-xl font-semibold font-mono tabular-nums text-[#101828]">
            {nextDuePolicy ? formatDateShort(nextDuePolicy.dueDate) : '—'}
          </div>
          <div className="text-xs text-[#475467] mt-1 truncate">
            {nextDuePolicy
              ? `${daysUntil(nextDuePolicy.dueDate)} days left · ${nextDuePolicy.insurer}`
              : 'No upcoming renewals'}
          </div>
        </div>

        <button
          onClick={() => onNavigate('planner')}
          className="p-5 text-left hover:bg-[#F7F8FA] transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-[#667085] mb-1.5">
            {t(UI.lapsedItems, language)}
          </div>
          <div
            className={`text-xl font-semibold font-mono tabular-nums ${
              lapsedPolicies.length > 0 ? 'text-[#B42318]' : 'text-[#067647]'
            }`}
          >
            {lapsedPolicies.length}
          </div>
          <div className="text-xs text-[#475467] mt-1">
            {lapsedPolicies.length > 0 ? 'Needs receipt or renewal' : 'None overdue'}
          </div>
        </button>

        <button
          onClick={() => onNavigate('missing_cover')}
          className="p-5 text-left hover:bg-[#F7F8FA] transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-[#667085] mb-1.5">
            {t(UI.legalGaps, language)}
          </div>
          <div
            className={`text-xl font-semibold font-mono tabular-nums ${
              legalGapCount > 0 ? 'text-[#B42318]' : 'text-[#067647]'
            }`}
          >
            {state.role === 'helper' ? '—' : legalGapCount}
          </div>
          <div className="text-xs text-[#475467] mt-1">
            {state.role === 'helper'
              ? 'Scoped to company motor'
              : legalGapCount > 0
              ? 'Required by law · Cannot dismiss'
              : 'All legal checks clear'}
          </div>
        </button>

        <div className="p-5">
          <div className="text-xs font-medium text-[#667085] mb-1.5">
            {t(UI.total12m, language)}
          </div>
          <div className="text-xl font-semibold font-mono tabular-nums text-[#101828]">
            {formatINR(total12m, lockScreenPrivacy)}
          </div>
          <div className="text-xs text-[#475467] mt-1">
            {excludedEstimatesCount > 0
              ? `Excludes ${excludedEstimatesCount} estimate`
              : includeEstimatesInTotal
              ? 'Includes estimates'
              : 'Confirmed amounts only'}
          </div>
        </div>
      </section>

      {/* Legal gaps at top */}
      {legalGaps.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#101828] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#B42318]" />
              Required by law — action needed
            </h2>
            <button
              onClick={() => onNavigate('missing_cover')}
              className="text-sm font-medium text-[#1B4D6E] hover:underline cursor-pointer whitespace-nowrap"
            >
              Open missing-cover check
            </button>
          </div>
          <div className="bg-white border border-[#FECDCA] rounded-xl divide-y divide-[#FEE4E2]">
            {legalGaps.map((gap) => (
              <div
                key={gap.id}
                className="p-4 md:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="text-xs font-medium text-[#B42318]">
                    Required by law · {gap.ruleSource}
                  </div>
                  <div className="text-sm font-semibold text-[#101828]">{gap.title}</div>
                  <div className="text-xs text-[#475467]">{gap.reason}</div>
                </div>
                <button
                  onClick={() => onNavigate('missing_cover')}
                  className="text-xs font-medium text-[#B42318] border border-[#FDA29B] bg-[#FEF3F2] hover:bg-[#FEE4E2] px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Resolve gap
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Upcoming renewals + Review */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <section className="lg:col-span-2 bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-[#101828]">
              {t(UI.upcomingRenewals, language)}
            </h2>
            <button
              onClick={() => onNavigate('planner')}
              className="text-sm font-medium text-[#1B4D6E] hover:underline cursor-pointer whitespace-nowrap"
            >
              {t(UI.fullPlanner, language)}
            </button>
          </div>
          <div className="divide-y divide-[#E4E7EC]">
            {actionablePolicies.slice(0, 5).map((policy) => {
              const d = daysUntil(policy.dueDate);
              return (
                <button
                  key={policy.id}
                  onClick={() => onSelectPolicy(policy)}
                  className="w-full px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 hover:bg-[#F7F8FA] transition-colors text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sm font-semibold text-[#101828]">{policy.insurer}</span>
                      <span className="text-sm text-[#475467] truncate">{policy.plan}</span>
                    </div>
                    <div className="text-xs text-[#667085] mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>{policy.holderName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{formatDateShort(policy.dueDate)}</span>
                      {policy.isEstimate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#B54708] font-medium">Estimate</span>
                        </>
                      )}
                      {policy.mergedCount > 1 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Merged ({policy.mergedCount} mailboxes)</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                    <div className="text-sm font-semibold font-mono tabular-nums text-[#101828]">
                      {formatINR(policy.premium, lockScreenPrivacy)}
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          d < 0 ? 'text-[#B42318]' : d <= 30 ? 'text-[#B54708]' : 'text-[#667085]'
                        }`}
                      >
                        {d < 0 ? `${Math.abs(d)}d overdue` : `${d}d left`}
                      </span>
                      <StatusText status={policy.status} language={language} compact />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-5">
          {state.role === 'owner' && (
            <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-3">
              <div className="text-xs font-medium text-[#667085]">
                {t(UI.needsHumanCheck, language)}
              </div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-[#101828]">
                {pendingReviews} {t(UI.reviewQueue, language).toLowerCase()}
              </div>
              <p className="text-sm text-[#475467]">
                Nothing enters the planner until verified beside the source email.
              </p>
              <button
                onClick={() => onNavigate('review')}
                className="w-full py-2 px-4 text-sm font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] transition-colors cursor-pointer"
              >
                {t(UI.openReviewQueue, language)}
              </button>
            </div>
          )}

          {state.role !== 'helper' && rules.length > 0 && (
            <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[#101828]">
                  {t(UI.coverageOverview, language)}
                </h3>
                <button
                  onClick={() => onNavigate('missing_cover')}
                  className="text-xs font-medium text-[#1B4D6E] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Inspect rules
                </button>
              </div>
              <div className="space-y-2.5">
                {coverageSummary.map(({ level, total, clear, open }) => {
                  const pct = total > 0 ? Math.round((clear / total) * 100) : 100;
                  const fillColor =
                    level === 'legal'
                      ? open > 0
                        ? 'bg-[#B42318]'
                        : 'bg-[#067647]'
                      : level === 'important'
                      ? 'bg-[#B54708]'
                      : 'bg-[#1B4D6E]';
                  return (
                    <div key={level} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#344054] font-medium">
                          {t(LEVEL_LABELS[level], language)}
                        </span>
                        <span className="font-mono tabular-nums text-[#667085]">
                          {clear}/{total} clear
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-[#F2F4F7] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${fillColor}`}
                          style={{ width: `${Math.max(open > 0 ? 8 : 0, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {healthPortingAlert && (
            <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#B54708]">
                <CalendarClock className="w-4 h-4 shrink-0" />
                60-day health reminder
              </div>
              <p className="text-sm font-semibold text-[#101828]">
                {healthPortingAlert.insurer} porting deadline soon
              </p>
              <p className="text-xs text-[#475467] leading-relaxed">
                Health switch requests must be filed at least 45 days before renewal ({formatDateShort(healthPortingAlert.dueDate)}).
              </p>
              <button
                onClick={() => onNavigate('compare')}
                className="text-xs font-medium text-[#1B4D6E] hover:underline pt-1 cursor-pointer"
              >
                Compare quotes
              </button>
            </div>
          )}

          <div className="bg-[#F2F4F7] border border-[#E4E7EC] rounded-xl p-4 space-y-1.5">
            <div className="text-xs font-semibold text-[#101828]">
              {t(UI.whatWasSearched, language)}
            </div>
            <p className="text-xs text-[#475467] leading-relaxed">
              {state.mailboxes.length > 0
                ? `${state.mailboxes.length} Gmail account${state.mailboxes.length === 1 ? '' : 's'} (${state.mailboxes.map((m) => m.address).join(', ')}) · Period: ${state.mailboxes[0].periodStart} – ${state.mailboxes[0].periodEnd}.`
                : 'No mailbox scanned yet.'}
            </p>
            <p className="text-xs text-[#667085] leading-relaxed">
              {t(UI.neverFullList, language)}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
