import React, { useState } from 'react';
import { Upload, X } from 'lucide-react';
import { Member, Policy, PolicyType } from '../types';
import { daysUntil } from '../utils/format';

interface AddPolicyModalProps {
  open: boolean;
  members: Member[];
  onClose: () => void;
  onAdd: (policy: Policy) => void;
}

export const AddPolicyModal: React.FC<AddPolicyModalProps> = ({
  open,
  members,
  onClose,
  onAdd,
}) => {
  const [insurer, setInsurer] = useState('');
  const [plan, setPlan] = useState('');
  const [policyNumber, setPolicyNumber] = useState('');
  const [type, setType] = useState<PolicyType>('health');
  const [holderId, setHolderId] = useState(members[0]?.id || 'm_owner');
  const [premium, setPremium] = useState('');
  const [coverAmount, setCoverAmount] = useState('1000000');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('2027-06-15');
  const [fileName, setFileName] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!insurer.trim() || !premium || !dueDate) return;
    const holder = members.find((m) => m.id === holderId) || members[0];
    const hasStart = Boolean(startDate);
    const derivedStart = hasStart
      ? startDate
      : (() => {
          const [y, m, d] = dueDate.split('-').map(Number);
          return `${y - 1}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        })();

    const daysLeft = daysUntil(dueDate);
    const derivedStatus =
      daysLeft < 0 ? 'looks_lapsed' : daysLeft <= 30 ? 'due_soon' : 'active';

    const newPolicy: Policy = {
      id: `p_manual_${Date.now()}`,
      insurer: insurer.trim(),
      plan: plan.trim() || `${type.toUpperCase()} policy`,
      policyNumber: policyNumber.trim() || `MAN-${Date.now().toString().slice(-5)}`,
      type,
      holderName: holder.name,
      holderId: holder.id,
      status: derivedStatus,
      premium: Number(premium),
      coverAmount: Number(coverAmount) || 0,
      startDate: derivedStart,
      endDate: dueDate,
      dueDate,
      isEstimate: !hasStart,
      estimateReason: !hasStart
        ? 'Start date was not entered; estimated as 1 year prior to due date.'
        : undefined,
      emergencyPhone: '1800-000-000',
      coveredMemberIds: [holder.id],
      sharedWithMemberIds: [],
      assignedToHelper: false,
      sourceMailboxAddresses: [fileName ? `Uploaded: ${fileName}` : 'Manual entry'],
      mergedCount: 1,
      features: [],
      evidence: [
        {
          id: `ev_m_${Date.now()}`,
          field: 'Added by user',
          value: fileName ? `PDF/Photo upload (${fileName})` : 'Manual entry',
          sourceEmailId: 'manual',
          sourceMailbox: 'Local upload',
          sourceSubject: fileName || 'Manual entry form',
          sourceDate: '2026-12-23',
          confidence: 'high',
          confirmedBy: holder.name,
        },
      ],
      documents: fileName
        ? [
            {
              id: `doc_m_${Date.now()}`,
              name: fileName,
              type: 'schedule',
              pages: 1,
              uploadedAt: '2026-12-23',
              locked: false,
              checksum: 'local-upload',
            },
          ]
        : [],
      emails: [],
      history: [],
      reminders: {
        daysBefore: type === 'health' ? [60, 30, 7, 1] : [30, 7, 1],
        channels: ['phone', 'email'],
        stoppedAfterPayment: false,
        healthSwitchReminder60d: type === 'health',
      },
    };
    onAdd(newPolicy);
    setInsurer('');
    setPlan('');
    setPolicyNumber('');
    setPremium('');
    setStartDate('');
    setFileName('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#101828]/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-policy-title"
    >
      <div className="bg-white border border-[#E4E7EC] rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between">
          <h2 id="add-policy-title" className="text-base font-semibold text-[#101828]">
            Add policy manually or upload PDF / photo
          </h2>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="text-[#667085] hover:text-[#101828] p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <label className="block border border-dashed border-[#D0D5DD] rounded-lg p-4 text-center bg-[#F7F8FA] cursor-pointer hover:bg-[#F2F4F7]">
            <Upload className="w-5 h-5 text-[#475467] mx-auto mb-1" />
            <div className="text-xs font-medium text-[#101828]">
              {fileName ? `Selected: ${fileName}` : 'Upload policy PDF or photo (optional)'}
            </div>
            <div className="text-xs text-[#667085]">
              File name saved with your policy record (PDF contents stay on your device)
            </div>
            <input
              type="file"
              accept=".pdf,image/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setFileName(file.name);
                  if (!insurer.trim()) {
                    const guessed = file.name.replace(/\.[^.]+$/, '').split(/[_-]/)[0];
                    if (guessed && guessed.length >= 2) setInsurer(guessed);
                  }
                }
              }}
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs text-[#475467]">
              Insurer *
              <input
                required
                value={insurer}
                onChange={(e) => setInsurer(e.target.value)}
                placeholder="e.g. New India Assurance"
                className="mt-1 w-full px-3 py-2 text-sm text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="text-xs text-[#475467]">
              Plan name
              <input
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
                placeholder="e.g. Bharat Griha Raksha"
                className="mt-1 w-full px-3 py-2 text-sm text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="text-xs text-[#475467]">
              Type
              <select
                value={type}
                onChange={(e) => setType(e.target.value as PolicyType)}
                className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg"
              >
                <option value="health">Health</option>
                <option value="motor">Motor</option>
                <option value="life">Life</option>
                <option value="accident">Personal accident</option>
                <option value="home">Home</option>
              </select>
            </label>
            <label className="text-xs text-[#475467]">
              Holder
              <select
                value={holderId}
                onChange={(e) => setHolderId(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.relationship})
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-[#475467]">
              Policy number
              <input
                value={policyNumber}
                onChange={(e) => setPolicyNumber(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm font-mono text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="text-xs text-[#475467]">
              Annual premium (INR) *
              <input
                required
                type="number"
                value={premium}
                onChange={(e) => setPremium(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm font-mono text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="text-xs text-[#475467]">
              Cover amount (INR)
              <input
                type="number"
                value={coverAmount}
                onChange={(e) => setCoverAmount(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm font-mono text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="text-xs text-[#475467]">
              Due date *
              <input
                required
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm font-mono text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="text-xs text-[#475467] sm:col-span-2">
              Start date (leave blank to label as estimate)
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm font-mono text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#475467] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] cursor-pointer"
            >
              Add policy
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
