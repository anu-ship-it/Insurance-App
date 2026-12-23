import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Lock,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Unplug,
} from 'lucide-react';
import { AppState, AuditEntry, Mailbox } from '../types';
import { EMAIL_CATEGORY_LABELS, UI, t } from '../i18n';
import { isDemoMailbox } from '../data/demoData';

interface MailboxesViewProps {
  state: AppState;
  onStartScan: (mailboxId: string) => void;
  onReconnectMailbox: (mailboxId: string) => void;
  onDisconnectMailbox: (mailboxId: string) => void;
  onConnectGoogleMailbox: () => void;
  onTogglePrivacyMode: (enabled: boolean) => void;
  onExportAllData: () => void;
  onOpenOfflineSheet: () => void;
  onSignOut: () => void;
  onEraseAccount: () => void;
  onResetDemoData?: () => void;
  isSeedingDemo?: boolean;
  scanProgress: { mailboxId: string; checked: number; total: number } | null;
  loadingAuditLogs?: boolean;
  hasMoreAuditLogs?: boolean;
  onLoadMoreAuditLogs?: () => void;
}

export const MailboxesView: React.FC<MailboxesViewProps> = ({
  state,
  onStartScan,
  onReconnectMailbox,
  onDisconnectMailbox,
  onConnectGoogleMailbox,
  onTogglePrivacyMode,
  onExportAllData,
  onOpenOfflineSheet,
  onSignOut,
  onEraseAccount,
  onResetDemoData,
  isSeedingDemo,
  scanProgress,
  loadingAuditLogs,
  hasMoreAuditLogs,
  onLoadMoreAuditLogs,
}) => {
  const { language } = state;
  const [eraseConfirmOpen, setEraseConfirmOpen] = useState(false);
  const [auditCategoryFilter, setAuditCategoryFilter] = useState<'all' | AuditEntry['category']>('all');
  const [auditSearch, setAuditSearch] = useState('');

  const filteredAudit = state.auditLog.filter((entry) => {
    if (auditCategoryFilter !== 'all' && entry.category !== auditCategoryFilter) return false;
    if (!auditSearch.trim()) return true;
    const q = auditSearch.toLowerCase();
    return (
      entry.action.toLowerCase().includes(q) ||
      entry.target.toLowerCase().includes(q) ||
      entry.who.toLowerCase().includes(q) ||
      (entry.newValue || '').toLowerCase().includes(q)
    );
  });

  if (state.role !== 'owner') {
    return (
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-10 text-center space-y-3 max-w-2xl mx-auto">
        <Lock className="w-6 h-6 text-[#475467] mx-auto" />
        <h1 className="text-lg font-semibold text-[#101828]">
          Mailbox connections are restricted to the account owner
        </h1>
        <p className="text-sm text-[#475467]">
          You can still open the offline emergency sheet for your allowed policies.
        </p>
        <button
          onClick={onOpenOfflineSheet}
          className="px-4 py-2 text-sm font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] cursor-pointer"
        >
          {t(UI.offlineEmergency, language)}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#101828]">
            {t(UI.mailboxesTitle, language)}
          </h1>
          <p className="text-sm text-[#475467] mt-1">
            Connected with read-only Gmail access (<code className="font-mono">gmail.readonly</code>). Access tokens live in memory only.
          </p>
          <p className="text-xs text-[#667085] mt-1 font-mono tabular-nums">
            Sync schedule: Initial 5-year scan · Incremental check every 15 min · Catch-up check every 6 hrs
          </p>
        </div>

        <button
          onClick={onConnectGoogleMailbox}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {t(UI.connectMailbox, language)}
        </button>
      </div>

      {/* Connected Gmail Accounts */}
      <section className="space-y-4">
        {state.mailboxes.length === 0 ? (
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-8 text-center text-sm text-[#475467]">
            No Gmail accounts connected. Click "{t(UI.connectMailbox, language)}" to sign in and verify an address before scanning.
          </div>
        ) : (
          state.mailboxes.map((mb: Mailbox) => {
            const isScanning = scanProgress?.mailboxId === mb.id;
            const demoMb = isDemoMailbox(mb.id);
            return (
              <div
                key={mb.id}
                className={`bg-white border rounded-xl p-5 space-y-4 ${
                  mb.status === 'disconnected' ? 'border-[#FEC84B]' : 'border-[#E4E7EC]'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-semibold inline-flex items-center gap-1 ${
                          mb.status === 'connected'
                            ? 'text-[#067647]'
                            : mb.status === 'scanning'
                            ? 'text-[#1B4D6E]'
                            : 'text-[#B54708]'
                        }`}
                      >
                        {mb.status === 'connected' && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {mb.status === 'disconnected' && <Unplug className="w-3.5 h-3.5" />}
                        {isScanning
                          ? 'Scanning...'
                          : mb.status === 'connected'
                          ? demoMb
                            ? 'Sample demo inbox (ready)'
                            : 'Live Gmail (read-only)'
                          : demoMb
                          ? 'Sample inbox paused'
                          : 'Disconnected'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[#667085]">{mb.scopes.join(', ')}</span>
                    </div>
                    <div className="text-base font-semibold text-[#101828]">
                      {mb.address}{' '}
                      <span className="text-sm font-normal text-[#667085]">· {mb.label}</span>
                    </div>
                    <div className="text-xs text-[#475467]">
                      Searched period: {mb.periodStart} – {mb.periodEnd} · Last scan: {mb.lastScan}
                      {mb.stoppedSince ? ` · Stopped since ${mb.stoppedSince}` : ''}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {mb.status === 'disconnected' ? (
                      <button
                        disabled={isScanning}
                        onClick={() => onReconnectMailbox(mb.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] disabled:opacity-60 cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                        {demoMb ? 'Reconnect & sync demo' : t(UI.reconnect, language)}
                      </button>
                    ) : (
                      <>
                        <button
                          disabled={isScanning}
                          onClick={() => onStartScan(mb.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                          {demoMb ? 'Sync demo inbox' : 'Scan Gmail'}
                        </button>
                        <button
                          onClick={() => onDisconnectMailbox(mb.id)}
                          className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#475467] hover:text-[#B42318] hover:border-[#FDA29B] cursor-pointer"
                        >
                          {t(UI.disconnect, language)}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {isScanning && scanProgress && (
                  <div className="space-y-1.5 bg-[#EEF4F8] rounded-lg p-3">
                    <div className="flex items-center justify-between text-xs font-medium text-[#1B4D6E]">
                      <span>
                        {demoMb
                          ? 'Syncing sample demo mailbox...'
                          : 'Reading matching insurance emails from Gmail...'}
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

                <div className="pt-3 border-t border-[#F2F4F7] flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[#475467]">
                  <span className="font-mono tabular-nums font-medium text-[#101828]">
                    {mb.emailsScanned.toLocaleString('en-IN')} emails checked · {mb.insuranceEmailsFound} insurance-related kept
                  </span>
                  {Object.entries(mb.categoryCounts).map(([cat, count]) => (
                    <span key={cat}>
                      {t(EMAIL_CATEGORY_LABELS[cat] || { en: cat, hi: cat }, language)}:{' '}
                      <span className="font-mono tabular-nums font-medium text-[#101828]">{count}</span>
                    </span>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Privacy & Data Controls */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-[#101828] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#475467]" />
            Privacy & safety controls
          </h2>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={state.lockScreenPrivacy}
              onChange={(e) => onTogglePrivacyMode(e.target.checked)}
              className="mt-1 rounded border-[#D0D5DD]"
            />
            <div>
              <div className="text-sm font-medium text-[#101828]">
                {t(UI.privacyMode, language)}
              </div>
              <div className="text-xs text-[#667085]">
                Masks policy numbers and rupee amounts across previews and lock-screen reminders.
              </div>
            </div>
          </label>

          <div className="pt-2 border-t border-[#F2F4F7] text-xs text-[#475467] space-y-1">
            <p>• Gmail &amp; Calendar access tokens stay in memory only and are never saved to the database.</p>
            <p>• Only emails matching insurance terms are kept and saved in your private PolicyDesk account database.</p>
            <p>• Email text is treated strictly as data; embedded instructions never trigger actions.</p>
          </div>
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-[#101828]">
            Your data & account session
          </h2>
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={onOpenOfflineSheet}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              {t(UI.offlineEmergency, language)}
            </button>
            <button
              onClick={onExportAllData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export all data (JSON)
            </button>
            {onResetDemoData && (
              <button
                onClick={onResetDemoData}
                disabled={isSeedingDemo}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#1B4D6E]/40 bg-[#EEF4F8] text-[#1B4D6E] hover:bg-[#E0ECF4] disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSeedingDemo ? 'animate-spin' : ''}`} />
                {isSeedingDemo ? 'Loading demo data...' : t(UI.resetDemo, language)}
              </button>
            )}
            <button
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#344054] hover:bg-[#F2F4F7] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>

          <div className="pt-3 border-t border-[#E4E7EC]">
            {!eraseConfirmOpen ? (
              <button
                onClick={() => setEraseConfirmOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#FDA29B] bg-[#FEF3F2] text-[#B42318] hover:bg-[#FEE4E2] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Erase saved data &amp; sign out
              </button>
            ) : (
              <div className="bg-[#FEF3F2] border border-[#FDA29B] rounded-lg p-3.5 space-y-2.5">
                <p className="text-xs font-medium text-[#B42318]">
                  This permanently deletes all saved policies, review items, quotes, family members, vehicles, and reminders from your PolicyDesk database and signs you out. It does NOT delete anything in Gmail or Google Calendar.
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      onEraseAccount();
                      setEraseConfirmOpen(false);
                    }}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#B42318] text-white cursor-pointer"
                  >
                    Yes, erase account data
                  </button>
                  <button
                    onClick={() => setEraseConfirmOpen(false)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#344054] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Audit log */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E7EC] flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#101828]">Audit trail</h2>
            <p className="text-xs text-[#667085] mt-0.5">
              Records Gmail scans, confirmations, edits, sharing updates, exports, and ignored prompt-injection flags.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#667085] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Search audit trail..."
                aria-label="Search audit trail"
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-[#D0D5DD] rounded-lg w-44 focus:outline-none focus:ring-2 focus:ring-[#1B4D6E]/25"
              />
            </div>
            <select
              value={auditCategoryFilter}
              onChange={(e) =>
                setAuditCategoryFilter(e.target.value as 'all' | AuditEntry['category'])
              }
              aria-label="Filter audit category"
              className="px-2.5 py-1.5 text-xs bg-white border border-[#D0D5DD] rounded-lg"
            >
              <option value="all">All events</option>
              <option value="mailbox">Mailbox</option>
              <option value="confirm">Confirm</option>
              <option value="edit">Edit</option>
              <option value="share">Share</option>
              <option value="security">Security</option>
              <option value="export">Export</option>
              <option value="view">View</option>
            </select>
          </div>
        </div>
        {loadingAuditLogs && state.auditLog.length === 0 ? (
          <div className="p-6 text-xs text-[#667085]">Loading audit history from database...</div>
        ) : state.auditLog.length === 0 ? (
          <div className="p-6 text-xs text-[#667085]">No audit events recorded yet.</div>
        ) : filteredAudit.length === 0 ? (
          <div className="p-6 text-xs text-[#667085]">No audit events match the current filter.</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-xs font-semibold text-[#475467]">
                    <th className="py-2.5 px-4">Time</th>
                    <th className="py-2.5 px-4">Who</th>
                    <th className="py-2.5 px-4">Action</th>
                    <th className="py-2.5 px-4">Target / Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EC] text-xs">
                  {filteredAudit.map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-2.5 px-4 font-mono text-[#667085] whitespace-nowrap">
                        {entry.timestamp}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-[#101828] whitespace-nowrap">
                        {entry.who}
                      </td>
                      <td
                        className={`py-2.5 px-4 font-medium ${
                          entry.category === 'security' ? 'text-[#B42318]' : 'text-[#344054]'
                        }`}
                      >
                        {entry.action}
                      </td>
                      <td className="py-2.5 px-4 text-[#475467]">
                        <span className="font-medium text-[#101828]">{entry.target}</span>
                        {entry.oldValue
                          ? ` (${entry.oldValue} → ${entry.newValue})`
                          : entry.newValue
                          ? ` · ${entry.newValue}`
                          : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {hasMoreAuditLogs && onLoadMoreAuditLogs && (
              <div className="px-5 py-3 border-t border-[#E4E7EC] bg-[#F7F8FA] flex justify-center">
                <button
                  onClick={onLoadMoreAuditLogs}
                  disabled={loadingAuditLogs}
                  className="px-4 py-1.5 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] disabled:opacity-60 cursor-pointer"
                >
                  {loadingAuditLogs ? 'Loading...' : 'Load more audit entries'}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};
