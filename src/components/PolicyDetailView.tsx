import React, { useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Calendar,
  CheckCircle2,
  Edit3,
  FileText,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Unlock,
  History,
  Info,
  X,
} from 'lucide-react';
import { EmailRecord, Member, Policy, Language, Role, Vehicle } from '../types';
import {
  daysUntil,
  formatDateShort,
  formatINR,
  formatINRCompact,
  maskPolicyNumber,
} from '../utils/format';
import { EMAIL_CATEGORY_LABELS, UI, t } from '../i18n';
import { StatusText } from './StatusText';

interface PolicyDetailViewProps {
  policy: Policy;
  language: Language;
  role: Role;
  lockScreenPrivacy: boolean;
  members?: Member[];
  vehicles?: Vehicle[];
  onOpenOfflineSheet?: () => void;
  onBack: () => void;
  onConfirmEvidence: (policyId: string, evidenceId: string) => void;
  onUpdatePolicyField: (
    policyId: string,
    field: 'premium' | 'dueDate' | 'holderName',
    value: string
  ) => void;
  onMarkRenewed: (policyId: string) => void;
  onUnlockDocument: (policyId: string, docId: string, savePassword: boolean) => void;
  onToggleReminderDay: (policyId: string, day: number) => void;
  onToggleReminderChannel: (policyId: string, channel: 'phone' | 'email') => void;
  onRequestCalendarSync: (policy: Policy) => void;
  onRequestCalendarDelete: (policy: Policy) => void;
}

export const PolicyDetailView: React.FC<PolicyDetailViewProps> = ({
  policy,
  language,
  role,
  lockScreenPrivacy,
  members = [],
  vehicles = [],
  onOpenOfflineSheet,
  onBack,
  onConfirmEvidence,
  onUpdatePolicyField,
  onMarkRenewed,
  onUnlockDocument,
  onToggleReminderDay,
  onToggleReminderChannel,
  onRequestCalendarSync,
  onRequestCalendarDelete,
}) => {
  const [editingField, setEditingField] = useState<'premium' | 'dueDate' | 'holderName' | null>(null);
  const [editValue, setEditValue] = useState('');
  const [unlockDocId, setUnlockDocId] = useState<string | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [savePassword, setSavePassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [previewEmail, setPreviewEmail] = useState<EmailRecord | null>(null);

  const d = daysUntil(policy.dueDate);
  const coveredPeople = members.filter(
    (m) => policy.coveredMemberIds.includes(m.id) || policy.holderId === m.id
  );
  const coveredVehicle = policy.coveredVehicleId
    ? vehicles.find((v) => v.id === policy.coveredVehicleId)
    : undefined;

  const startEdit = (field: 'premium' | 'dueDate' | 'holderName', current: string) => {
    setEditingField(field);
    setEditValue(current);
  };

  const commitEdit = () => {
    if (!editingField || !editValue.trim()) return;
    onUpdatePolicyField(policy.id, editingField, editValue.trim());
    setEditingField(null);
  };

  const submitUnlock = (docId: string) => {
    if (!passwordInput.trim()) {
      setPasswordNotice('Enter the PDF password from your insurer hint to open.');
      return;
    }
    onUnlockDocument(policy.id, docId, savePassword);
    setPasswordNotice(
      savePassword
        ? 'Document opened in session. Password saved as requested.'
        : 'Document opened once. Password was NOT saved (spec rule S4).'
    );
    setUnlockDocId(null);
    setPasswordInput('');
    setSavePassword(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475467] hover:text-[#101828] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {t(UI.back, language)}
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenOfflineSheet && (
            <button
              type="button"
              onClick={onOpenOfflineSheet}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              Show offline card
            </button>
          )}
          <a
            href={`tel:${policy.emergencyPhone}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] transition-colors whitespace-nowrap"
          >
            <Phone className="w-3.5 h-3.5" />
            Call {policy.emergencyPhone}
          </a>
          {(policy.status === 'due_soon' ||
            policy.status === 'looks_lapsed' ||
            policy.status === 'active') && (
            <button
              onClick={() => onMarkRenewed(policy.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] transition-colors whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {t(UI.markRenewed, language)}
            </button>
          )}
        </div>
      </div>

      {/* Header Summary Card */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#667085]">
              <StatusText status={policy.status} language={language} compact />
              <span aria-hidden="true">·</span>
              <span className="font-mono">
                {maskPolicyNumber(policy.policyNumber, lockScreenPrivacy)}
              </span>
              {policy.mergedCount > 1 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#1B4D6E] font-medium">
                    Merged from {policy.mergedCount} mailboxes
                  </span>
                </>
              )}
              {policy.forwardedBy && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Forwarded by {policy.forwardedBy}</span>
                </>
              )}
            </div>
            <h1 className="text-2xl font-semibold text-[#101828]">
              {policy.insurer} — {policy.plan}
            </h1>
            <p className="text-sm text-[#475467]">
              Holder: <span className="font-medium text-[#101828]">{policy.holderName}</span>
              {' · '}Sources: {policy.sourceMailboxAddresses.join(', ')}
            </p>
          </div>
          <div className="md:text-right shrink-0">
            <div className="text-xs text-[#667085]">Sum insured / IDV</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#101828]">
              {formatINRCompact(policy.coverAmount)}
            </div>
          </div>
        </div>

        {policy.isEstimate && (
          <div className="bg-[#FFFAEB] border border-[#FEC84B] rounded-lg px-4 py-3 text-sm text-[#475467] flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#B54708] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[#101828]">Estimated date: </span>
              {policy.estimateReason}
            </div>
          </div>
        )}

        {/* Inline editable key facts */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-[#E4E7EC]">
          <div>
            <div className="text-xs text-[#667085] mb-1">Renewal premium</div>
            {editingField === 'premium' ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  className="w-28 px-2 py-1 text-sm font-mono border border-[#D0D5DD] rounded"
                />
                <button onClick={commitEdit} className="text-xs font-medium text-[#1B4D6E] cursor-pointer">
                  Save
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold font-mono tabular-nums text-[#101828]">
                  {formatINR(policy.premium, lockScreenPrivacy)}
                </span>
                {role === 'owner' && (
                  <button
                    onClick={() => startEdit('premium', String(policy.premium))}
                    className="text-[#667085] hover:text-[#1B4D6E] cursor-pointer"
                    aria-label="Edit premium"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          <div>
            <div className="text-xs text-[#667085] mb-1">Due date</div>
            {editingField === 'dueDate' ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  className="px-2 py-1 text-xs font-mono border border-[#D0D5DD] rounded"
                />
                <button onClick={commitEdit} className="text-xs font-medium text-[#1B4D6E] cursor-pointer">
                  Save
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold font-mono tabular-nums text-[#101828]">
                  {formatDateShort(policy.dueDate)}
                </span>
                {role === 'owner' && (
                  <button
                    onClick={() => startEdit('dueDate', policy.dueDate)}
                    className="text-[#667085] hover:text-[#1B4D6E] cursor-pointer"
                    aria-label="Edit due date"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
            <div className="text-xs text-[#667085] mt-0.5">
              {d < 0 ? `${Math.abs(d)} days overdue` : `${d} days left`}
            </div>
          </div>

          <div>
            <div className="text-xs text-[#667085] mb-1">Policy holder</div>
            {editingField === 'holderName' ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  className="w-36 px-2 py-1 text-xs border border-[#D0D5DD] rounded"
                />
                <button onClick={commitEdit} className="text-xs font-medium text-[#1B4D6E] cursor-pointer">
                  Save
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-[#101828] truncate">
                  {policy.holderName}
                </span>
                {role === 'owner' && (
                  <button
                    onClick={() => startEdit('holderName', policy.holderName)}
                    className="text-[#667085] hover:text-[#1B4D6E] cursor-pointer shrink-0"
                    aria-label="Edit holder"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          <div>
            <div className="text-xs text-[#667085] mb-1">Start – end term</div>
            <div className="text-sm font-mono tabular-nums text-[#344054]">
              {formatDateShort(policy.startDate)} – {formatDateShort(policy.endDate)}
            </div>
            {policy.gracePeriodDays !== undefined && (
              <div className="text-xs text-[#667085] mt-0.5">
                Grace period: {policy.gracePeriodDays} days
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Covered people & vehicle */}
      {(coveredPeople.length > 0 || coveredVehicle || policy.nominee) && (
        <section className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-3">
          <h2 className="text-base font-semibold text-[#101828]">
            {t(UI.coveredPeople, language)}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            {coveredPeople.length > 0 && (
              <div className="space-y-1">
                <div className="text-xs text-[#667085]">Covered members</div>
                <div className="text-[#101828] font-medium">
                  {coveredPeople.map((m) => `${m.name} (${m.relationship})`).join(', ')}
                </div>
              </div>
            )}
            {coveredVehicle && (
              <div className="space-y-1">
                <div className="text-xs text-[#667085]">Vehicle</div>
                <div className="text-[#101828] font-medium">
                  {coveredVehicle.name}{' '}
                  <span className="font-mono text-xs text-[#475467]">
                    · {coveredVehicle.registration}
                  </span>
                </div>
                <div className="text-xs text-[#667085]">
                  {coveredVehicle.ownerType === 'company' ? 'Company-owned' : 'Individual owner'}
                  {coveredVehicle.financed ? ' · Financed' : ''}
                  {' · '}{coveredVehicle.purchaseYear}
                </div>
              </div>
            )}
            {policy.nominee && (
              <div className="space-y-1">
                <div className="text-xs text-[#667085]">Nominee</div>
                <div className="text-[#101828] font-medium">{policy.nominee}</div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Split motor cover sections (Spec page 3 & 5: 4-section private motor rule) */}
      {policy.coverSections && policy.coverSections.length > 0 && (
        <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E7EC]">
            <h2 className="text-base font-semibold text-[#101828]">
              Separate motor cover sections
            </h2>
            <p className="text-xs text-[#667085] mt-0.5">
              Third-party liability and own-damage carry separate dates and reminders. From 15 Dec 2026 private motor policies use four sections.
            </p>
          </div>
          <div className="divide-y divide-[#E4E7EC]">
            {policy.coverSections.map((sec) => (
              <div
                key={sec.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <div className="text-sm font-semibold text-[#101828]">
                    {sec.name}{' '}
                    <span className="text-xs font-normal text-[#667085]">
                      ({sec.optional ? 'Optional' : 'Compulsory'})
                    </span>
                  </div>
                  {sec.note && (
                    <div className="text-xs text-[#475467]">{sec.note}</div>
                  )}
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="text-xs font-mono tabular-nums text-[#475467]">
                    Ends {formatDateShort(sec.endDate)}
                  </span>
                  <StatusText status={sec.status} language={language} compact />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Plan features & clauses */}
      {policy.features.length > 0 && (
        <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E7EC]">
            <h2 className="text-base font-semibold text-[#101828]">
              {t(UI.planFeatures, language)}
            </h2>
            <p className="text-xs text-[#667085] mt-0.5">
              Extracted clauses and limits with source references. Items not stated in your document are marked unclear, never assumed missing.
            </p>
          </div>
          <div className="divide-y divide-[#E4E7EC]">
            {policy.features.map((feat, idx) => (
              <div
                key={`${feat.name}-${idx}`}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="font-semibold text-[#101828]">{feat.name}</div>
                  <div className="text-xs text-[#475467]">
                    {feat.value}
                    {feat.limit ? ` · Limit: ${feat.limit}` : ''}
                    {feat.waitingPeriod ? ` · Waiting: ${feat.waitingPeriod}` : ''}
                    {feat.sourcePage ? ` · ${feat.sourcePage}` : ''}
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold shrink-0 ${
                    feat.status === 'present'
                      ? 'text-[#067647]'
                      : feat.status === 'missing'
                      ? 'text-[#B42318]'
                      : 'text-[#B54708]'
                  }`}
                >
                  {feat.status === 'present'
                    ? 'Present'
                    : feat.status === 'missing'
                    ? 'Missing'
                    : 'Unclear'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Documents & Locked PDF flow (M5, S4) */}
        <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#101828] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#475467]" />
              Documents (available offline)
            </h2>
          </div>
          {passwordNotice && (
            <div className="px-5 py-2.5 bg-[#EEF4F8] text-xs text-[#1B4D6E] border-b border-[#E4E7EC]">
              {passwordNotice}
            </div>
          )}
          <div className="divide-y divide-[#E4E7EC]">
            {policy.documents.length === 0 ? (
              <div className="p-5 text-sm text-[#667085]">
                No PDF attached yet.
              </div>
            ) : (
              policy.documents.map((doc) => (
                <div key={doc.id} className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#101828] break-all">
                        {doc.name}
                      </div>
                      <div className="text-xs text-[#667085] mt-0.5">
                        {doc.pages} pages · Uploaded {formatDateShort(doc.uploadedAt)} · {doc.checksum}
                      </div>
                    </div>
                    {doc.locked && !doc.unlockedInSession ? (
                      <button
                        onClick={() => setUnlockDocId(unlockDocId === doc.id ? null : doc.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5 text-[#B54708]" />
                        Unlock PDF
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#067647] shrink-0">
                        <Unlock className="w-3.5 h-3.5" />
                        {doc.unlockedInSession ? 'Unlocked' : 'Readable'}
                      </span>
                    )}
                  </div>

                  {doc.locked && !doc.unlockedInSession && (
                    <div className="text-xs text-[#475467] bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg p-3">
                      <span className="font-semibold text-[#101828]">Password hint from insurer: </span>
                      {doc.passwordHint}
                    </div>
                  )}

                  {unlockDocId === doc.id && (
                    <div className="space-y-2.5 pt-1">
                      <div className="flex items-center gap-2">
                        <input
                          type="password"
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder="Enter PDF password"
                          className="flex-1 px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B4D6E]/25"
                        />
                        <button
                          onClick={() => submitUnlock(doc.id)}
                          className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] cursor-pointer"
                        >
                          Open
                        </button>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs text-[#475467] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={savePassword}
                          onChange={(e) => setSavePassword(e.target.checked)}
                          className="rounded border-[#D0D5DD]"
                        />
                        Save password (unchecked by default — used once and forgotten)
                      </label>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* Reminder settings (P4, P5, P7) */}
        <section className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#101828] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#475467]" />
              Reminders
            </h2>
            {policy.reminders.stoppedAfterPayment && (
              <span className="text-xs font-medium text-[#067647]">
                Stopped after payment confirmed
              </span>
            )}
          </div>
          <p className="text-xs text-[#475467]">
            Reminders stop only when payment is confirmed — never on a payment link alone.
            {policy.type === 'health' &&
              ' Health policies include a 60-day alert because switch requests are due 45 days before renewal.'}
          </p>
          <div className="space-y-2">
            <div className="text-xs font-medium text-[#344054]">Days before due date</div>
            <div className="flex flex-wrap gap-2">
              {[60, 30, 14, 7, 1].map((day) => {
                const active = policy.reminders.daysBefore.includes(day);
                return (
                  <button
                    key={day}
                    onClick={() => onToggleReminderDay(policy.id, day)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1B4D6E] text-white border-[#1B4D6E]'
                        : 'bg-white text-[#475467] border-[#D0D5DD] hover:bg-[#F2F4F7]'
                    }`}
                  >
                    {day} days
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-2">
            <div className="text-xs font-medium text-[#344054]">Channels</div>
            <div className="flex gap-2">
              {(['phone', 'email'] as const).map((ch) => {
                const active = policy.reminders.channels.includes(ch);
                return (
                  <button
                    key={ch}
                    onClick={() => onToggleReminderChannel(policy.id, ch)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EEF4F8] text-[#1B4D6E] border-[#1B4D6E]/40'
                        : 'bg-white text-[#475467] border-[#D0D5DD]'
                    }`}
                  >
                    {ch === 'phone' ? 'Phone notification' : 'Email'}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-[#F2F4F7] flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onRequestCalendarSync(policy)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#1B4D6E]/40 bg-[#EEF4F8] text-[#1B4D6E] hover:bg-[#E0ECF4] cursor-pointer whitespace-nowrap"
            >
              <Calendar className="w-3.5 h-3.5" />
              {policy.calendarEventId ? 'Update Calendar event' : 'Add to Google Calendar'}
            </button>
            {policy.calendarEventLink && (
              <a
                href={policy.calendarEventLink}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-medium text-[#1B4D6E] hover:underline px-2 py-1 whitespace-nowrap"
              >
                Open in Calendar
              </a>
            )}
            {policy.calendarEventId && (
              <button
                type="button"
                onClick={() => onRequestCalendarDelete(policy)}
                className="text-xs font-medium text-[#B42318] hover:underline px-2 py-1 cursor-pointer whitespace-nowrap"
              >
                Remove from Calendar
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Extracted values with source & confidence (M7) */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E7EC]">
          <h2 className="text-base font-semibold text-[#101828] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#475467]" />
            Extracted evidence & confidence
          </h2>
        </div>
        {policy.evidence.length === 0 ? (
          <div className="p-5 text-sm text-[#667085]">No extracted evidence items stored.</div>
        ) : (
          <div className="divide-y divide-[#E4E7EC]">
            {policy.evidence.map((ev) => (
              <div
                key={ev.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="text-sm font-semibold text-[#101828]">
                    {ev.field}: <span className="font-mono">{ev.value}</span>
                  </div>
                  <div className="text-xs text-[#667085]">
                    Source: {ev.sourceSubject} ({ev.sourceMailbox}, {formatDateShort(ev.sourceDate)})
                    {ev.documentPage ? ` · ${ev.documentPage}` : ''}
                    {' · '}Confidence: {ev.confidence}
                  </div>
                </div>
                {ev.confirmedBy ? (
                  <span className="text-xs font-medium text-[#067647] shrink-0">
                    Confirmed: {ev.confirmedBy}
                  </span>
                ) : (
                  <button
                    onClick={() => onConfirmEvidence(policy.id, ev.id)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] cursor-pointer shrink-0"
                  >
                    Confirm value
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Email history & Previous terms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E7EC]">
            <h2 className="text-base font-semibold text-[#101828] flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#475467]" />
              Source email history
            </h2>
          </div>
          {policy.emails.length === 0 ? (
            <div className="p-5 text-sm text-[#667085]">No linked emails for this policy.</div>
          ) : (
            <div className="divide-y divide-[#E4E7EC]">
              {policy.emails.map((em) => (
                <div key={em.id} className="p-5 space-y-1.5">
                  <div className="text-xs text-[#667085] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-[#1B4D6E]">
                        {t(EMAIL_CATEGORY_LABELS[em.category] || { en: em.category, hi: em.category }, language)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateShort(em.date)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{em.mailboxAddress}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setPreviewEmail(em)}
                        className="font-medium text-[#1B4D6E] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        Preview email
                      </button>
                      {em.gmailUrl && (
                        <a
                          href={em.gmailUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-[#475467] hover:text-[#1B4D6E] hover:underline whitespace-nowrap"
                        >
                          Open in Gmail
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="text-sm font-semibold text-[#101828]">{em.subject}</div>
                  <p className="text-xs text-[#475467] leading-relaxed">{em.snippet}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E7EC]">
            <h2 className="text-base font-semibold text-[#101828] flex items-center gap-2">
              <History className="w-4 h-4 text-[#475467]" />
              Term history
            </h2>
          </div>
          {policy.history.length === 0 ? (
            <div className="p-5 text-sm text-[#667085]">
              No previous terms recorded yet. Confirming renewal moves the old term here.
            </div>
          ) : (
            <div className="divide-y divide-[#E4E7EC]">
              {policy.history.map((term) => (
                <div key={term.id} className="px-5 py-4 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium text-[#101828]">
                      {formatDateShort(term.startDate)} – {formatDateShort(term.endDate)}
                    </div>
                    <div className="text-xs text-[#667085]">
                      Cover {formatINRCompact(term.coverAmount)}
                      {term.confirmedAt ? ` · Confirmed ${formatDateShort(term.confirmedAt)}` : ''}
                    </div>
                  </div>
                  <div className="font-mono tabular-nums font-semibold text-[#344054]">
                    {formatINR(term.premium, lockScreenPrivacy)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Inline source email preview modal */}
      {previewEmail && (
        <div
          className="fixed inset-0 z-50 bg-[#101828]/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="email-preview-title"
          onClick={() => setPreviewEmail(null)}
        >
          <div
            className="bg-white border border-[#E4E7EC] rounded-xl w-full max-w-lg max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#1B4D6E]">
                  {t(
                    EMAIL_CATEGORY_LABELS[previewEmail.category] || {
                      en: previewEmail.category,
                      hi: previewEmail.category,
                    },
                    language
                  )}
                  {' · '}
                  <span className="font-mono text-[#667085]">{formatDateShort(previewEmail.date)}</span>
                </div>
                <h3 id="email-preview-title" className="text-base font-semibold text-[#101828] mt-1">
                  {previewEmail.subject}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewEmail(null)}
                aria-label="Close email preview"
                className="text-[#667085] hover:text-[#101828] p-1 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="text-xs text-[#667085] space-y-1">
                <div>
                  From: <span className="text-[#101828] font-medium">{previewEmail.from}</span>
                </div>
                <div>
                  Mailbox: <span className="text-[#344054] font-mono">{previewEmail.mailboxAddress}</span>
                </div>
                {previewEmail.attachmentName && (
                  <div>
                    Attachment:{' '}
                    <span className="text-[#344054] font-medium">
                      {previewEmail.attachmentName}
                    </span>
                    {previewEmail.lockedPdf ? ' · Password-protected' : ''}
                  </div>
                )}
              </div>
              <div className="bg-[#F7F8FA] border border-[#E4E7EC] rounded-lg p-4 text-xs text-[#344054] leading-relaxed whitespace-pre-wrap">
                {previewEmail.snippet}
              </div>
              {previewEmail.passwordHint && (
                <div className="text-xs text-[#475467]">
                  <span className="font-semibold text-[#101828]">Password hint: </span>
                  {previewEmail.passwordHint}
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E4E7EC]">
                {previewEmail.gmailUrl && (
                  <a
                    href={previewEmail.gmailUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#1B4D6E] hover:bg-[#EEF4F8] whitespace-nowrap"
                  >
                    Open in Gmail
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewEmail(null)}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
