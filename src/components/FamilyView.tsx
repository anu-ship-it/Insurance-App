import React, { useState } from 'react';
import { Car, Plus, Users } from 'lucide-react';
import { AppState, Member, Policy, Vehicle } from '../types';
import { formatDateShort, formatINRCompact } from '../utils/format';
import { ROLE_LABELS, UI, t } from '../i18n';

interface FamilyViewProps {
  state: AppState;
  visiblePolicies: Policy[];
  onToggleShareFamily: (policyId: string) => void;
  onToggleAssignHelper: (policyId: string) => void;
  onToggleVehicleSold: (vehicleId: string) => void;
  onAddMember: (member: Member) => void;
  onAddVehicle: (vehicle: Vehicle) => void;
}

export const FamilyView: React.FC<FamilyViewProps> = ({
  state,
  visiblePolicies,
  onToggleShareFamily,
  onToggleAssignHelper,
  onToggleVehicleSold,
  onAddMember,
  onAddVehicle,
}) => {
  const { language, role } = state;
  const scopedMembers =
    role === 'helper'
      ? state.members.filter((m) => m.role === 'helper')
      : state.members;
  const scopedVehicles =
    role === 'helper'
      ? state.vehicles.filter((v) => v.ownerType === 'company')
      : state.vehicles;
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [showVehicleForm, setShowVehicleForm] = useState(false);

  const [mName, setMName] = useState('');
  const [mRel, setMRel] = useState('Child');
  const [mDob, setMDob] = useState('2018-01-01');
  const [mEmail, setMEmail] = useState('');

  const [vName, setVName] = useState('');
  const [vReg, setVReg] = useState('');
  const [vType, setVType] = useState<'car' | 'two_wheeler'>('car');
  const [vOwnerType, setVOwnerType] = useState<'individual' | 'company'>('individual');

  const submitMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mName.trim()) return;
    onAddMember({
      id: `m_${Date.now()}`,
      name: mName.trim(),
      relationship: mRel.trim() || 'Family',
      dob: mDob,
      role: 'family',
      email: mEmail.trim() || 'added@sharma.home',
      earningAdult: false,
      homeOwner: false,
    });
    setMName('');
    setMEmail('');
    setShowMemberForm(false);
  };

  const submitVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vName.trim() || !vReg.trim()) return;
    onAddVehicle({
      id: `v_${Date.now()}`,
      name: vName.trim(),
      registration: vReg.trim().toUpperCase(),
      type: vType,
      ownerType: vOwnerType,
      ownerLabel:
        vOwnerType === 'company' ? 'Company-owned' : 'Individual family owner',
      purchaseYear: 2026,
      usedOnPublicRoads: true,
      sold: false,
      financed: false,
    });
    setVName('');
    setVReg('');
    setShowVehicleForm(false);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#101828]">
          {t(UI.familyTitle, language)}
        </h1>
        <p className="text-sm text-[#475467] mt-1">
          Manage who and what each policy covers, and control sharing permissions for family members and accounts staff.
        </p>
      </div>

      {/* Members */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#101828] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#475467]" />
            Household & access roles
          </h2>
          {role === 'owner' && (
            <button
              onClick={() => setShowMemberForm(!showMemberForm)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B4D6E] hover:underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add member
            </button>
          )}
        </div>

        {showMemberForm && (
          <form
            onSubmit={submitMember}
            className="bg-white border border-[#E4E7EC] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <label className="text-xs text-[#475467]">
              Full name *
              <input
                required
                value={mName}
                onChange={(e) => setMName(e.target.value)}
                className="mt-1 w-full px-3 py-1.5 text-sm text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="text-xs text-[#475467]">
              Relationship
              <input
                value={mRel}
                onChange={(e) => setMRel(e.target.value)}
                className="mt-1 w-full px-3 py-1.5 text-sm text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="text-xs text-[#475467]">
              Date of birth
              <input
                type="date"
                value={mDob}
                onChange={(e) => setMDob(e.target.value)}
                className="mt-1 w-full px-3 py-1.5 text-sm font-mono text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="text-xs text-[#475467]">
              Email
              <input
                type="email"
                value={mEmail}
                onChange={(e) => setMEmail(e.target.value)}
                className="mt-1 w-full px-3 py-1.5 text-sm text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] cursor-pointer"
            >
              Save member
            </button>
          </form>
        )}

        <div className="bg-white border border-[#E4E7EC] rounded-xl divide-y divide-[#E4E7EC]">
          {scopedMembers.map((m) => (
            <div
              key={m.id}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <div className="text-sm font-semibold text-[#101828]">
                  {m.name}{' '}
                  <span className="font-normal text-[#667085]">· {m.relationship}</span>
                </div>
                <div className="text-xs text-[#667085] mt-0.5">
                  {t(ROLE_LABELS[m.role], language)} · DOB {formatDateShort(m.dob)} · {m.email}
                </div>
                {m.notes && (
                  <div className="text-xs text-[#475467] mt-1">{m.notes}</div>
                )}
              </div>
              <div className="text-xs font-mono text-[#475467] shrink-0">
                {visiblePolicies.filter(
                  (p) => p.coveredMemberIds.includes(m.id) || p.holderId === m.id
                ).length}{' '}
                policies
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Vehicles */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#101828] flex items-center gap-2">
            <Car className="w-4 h-4 text-[#475467]" />
            Vehicles (individual vs company ownership)
          </h2>
          {role === 'owner' && (
            <button
              onClick={() => setShowVehicleForm(!showVehicleForm)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B4D6E] hover:underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add vehicle
            </button>
          )}
        </div>

        {showVehicleForm && (
          <form
            onSubmit={submitVehicle}
            className="bg-white border border-[#E4E7EC] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <label className="text-xs text-[#475467]">
              Vehicle model *
              <input
                required
                value={vName}
                onChange={(e) => setVName(e.target.value)}
                placeholder="e.g. Hyundai Creta"
                className="mt-1 w-full px-3 py-1.5 text-sm text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="text-xs text-[#475467]">
              Registration *
              <input
                required
                value={vReg}
                onChange={(e) => setVReg(e.target.value)}
                placeholder="MH-12-XX-1234"
                className="mt-1 w-full px-3 py-1.5 text-sm font-mono text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="text-xs text-[#475467]">
              Type
              <select
                value={vType}
                onChange={(e) => setVType(e.target.value as 'car' | 'two_wheeler')}
                className="mt-1 w-full px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-lg"
              >
                <option value="car">Car</option>
                <option value="two_wheeler">Two-wheeler</option>
              </select>
            </label>
            <label className="text-xs text-[#475467]">
              Ownership
              <select
                value={vOwnerType}
                onChange={(e) => setVOwnerType(e.target.value as 'individual' | 'company')}
                className="mt-1 w-full px-3 py-1.5 text-sm bg-white border border-[#D0D5DD] rounded-lg"
              >
                <option value="individual">Individual (CPA required)</option>
                <option value="company">Company (CPA N/A)</option>
              </select>
            </label>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] cursor-pointer"
            >
              Save vehicle
            </button>
          </form>
        )}

        <div className="bg-white border border-[#E4E7EC] rounded-xl divide-y divide-[#E4E7EC]">
          {scopedVehicles.map((v) => (
            <div
              key={v.id}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className={`text-sm font-semibold ${v.sold ? 'text-[#667085] line-through' : 'text-[#101828]'}`}>
                  {v.name}{' '}
                  <span className="font-mono font-normal text-xs text-[#667085]">
                    · {v.registration}
                  </span>
                </div>
                <div className="text-xs text-[#667085] mt-0.5">
                  {v.ownerLabel} · {v.ownerType === 'company' ? 'Owner-driver PA N/A' : 'Owner-driver PA ₹15L applies'} ·{' '}
                  {v.purchaseYear}
                  {v.financed ? ' · Financed' : ''}
                </div>
              </div>
              {role === 'owner' && (
                <button
                  onClick={() => onToggleVehicleSold(v.id)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#344054] hover:bg-[#F2F4F7] cursor-pointer shrink-0"
                >
                  {v.sold ? 'Mark still owned' : 'Mark sold'}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Policy sharing matrix (Owner only) */}
      {role === 'owner' && (
        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-[#101828]">
              Policy sharing & access controls
            </h2>
            <p className="text-xs text-[#667085] mt-0.5">
              Changes immediately affect what the Family member and Helper (accounts) role views can see.
            </p>
          </div>
          <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-xs font-semibold text-[#475467]">
                  <th className="py-3 px-4">Policy</th>
                  <th className="py-3 px-4">Cover</th>
                  <th className="py-3 px-4">Shared with family</th>
                  <th className="py-3 px-4">Assigned to helper</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC] text-sm">
                {state.policies.map((p) => {
                  const isSharedFamily = p.sharedWithMemberIds.length > 0;
                  const helperAllowed = p.type === 'motor';
                  return (
                    <tr key={p.id}>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#101828]">
                          {p.insurer} — {p.plan}
                        </div>
                        <div className="text-xs text-[#667085]">
                          {p.type} · {p.holderName}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#475467]">
                        {formatINRCompact(p.coverAmount)}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          onClick={() => onToggleShareFamily(p.id)}
                          className={`px-3 py-1 text-xs font-medium rounded-lg border cursor-pointer ${
                            isSharedFamily
                              ? 'bg-[#EEF4F8] text-[#1B4D6E] border-[#1B4D6E]/40'
                              : 'bg-white text-[#667085] border-[#D0D5DD]'
                          }`}
                        >
                          {isSharedFamily ? 'Shared' : 'Private'}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        {helperAllowed ? (
                          <button
                            onClick={() => onToggleAssignHelper(p.id)}
                            className={`px-3 py-1 text-xs font-medium rounded-lg border cursor-pointer ${
                              p.assignedToHelper
                                ? 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6]'
                                : 'bg-white text-[#667085] border-[#D0D5DD]'
                            }`}
                          >
                            {p.assignedToHelper ? 'Assigned' : 'Not assigned'}
                          </button>
                        ) : (
                          <span className="text-xs text-[#667085]">
                            Blocked (no health/life docs)
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
