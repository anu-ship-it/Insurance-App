import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Plus,
  Trash2,
} from 'lucide-react';
import { AppState, Policy, Quote } from '../types';
import {
  formatDateShort,
  formatINR,
  formatINRCompact,
} from '../utils/format';
import { UI, t } from '../i18n';

interface CompareViewProps {
  state: AppState;
  visiblePolicies: Policy[];
  onAddQuote: (quote: Quote) => void;
  onDeleteQuote: (quoteId: string) => void;
}

export const CompareView: React.FC<CompareViewProps> = ({
  state,
  visiblePolicies,
  onAddQuote,
  onDeleteQuote,
}) => {
  const { language, lockScreenPrivacy } = state;
  const comparablePolicies = visiblePolicies.filter(
    (p) => p.status !== 'cancelled' && p.status !== 'no_renewal_needed'
  );

  const [selectedPolicyId, setSelectedPolicyId] = useState<string>(
    comparablePolicies.find((p) => p.id === 'p_health_floater')?.id ||
      comparablePolicies[0]?.id ||
      ''
  );
  const [showAddForm, setShowAddForm] = useState(false);
  const [addMode, setAddMode] = useState<'typed' | 'forwarded_email' | 'pdf_upload'>('typed');

  // Quote form state
  const [insurer, setInsurer] = useState('');
  const [plan, setPlan] = useState('');
  const [premium, setPremium] = useState('');
  const [coverAmount, setCoverAmount] = useState('1500000');
  const [roomRentLimit, setRoomRentLimit] = useState('No limit');
  const [copay, setCopay] = useState('None');
  const [waitingPeriod, setWaitingPeriod] = useState('36 months');
  const [addOnsText, setAddOnsText] = useState('');
  const [ageBasis, setAgeBasis] = useState('44, 41, 12 yrs');
  const [cityBasis, setCityBasis] = useState('Pune (Zone B)');
  const [emailPaste, setEmailPaste] = useState('');
  const [pdfFileName, setPdfFileName] = useState('');
  const [extractNote, setExtractNote] = useState<string | null>(null);

  const effectivePolicyId = comparablePolicies.some((p) => p.id === selectedPolicyId)
    ? selectedPolicyId
    : comparablePolicies[0]?.id || '';
  const selectedPolicy = comparablePolicies.find((p) => p.id === effectivePolicyId);
  const personalQuotes = useMemo(
    () =>
      state.quotes.filter(
        (q) => q.policyId === effectivePolicyId && q.sourceKind === 'personal'
      ),
    [state.quotes, effectivePolicyId]
  );
  const samplePrices = useMemo(
    () =>
      state.quotes.filter(
        (q) => q.policyId === effectivePolicyId && q.sourceKind === 'published_sample'
      ),
    [state.quotes, effectivePolicyId]
  );

  const parseEmailSnippet = () => {
    const raw = emailPaste;
    if (!raw.trim()) {
      setExtractNote('Paste quote email text first.');
      return;
    }
    const found: string[] = [];
    const amtMatch = raw.match(/(?:₹|Rs\.?|INR)\s*([0-9,]{4,8})/i);
    if (amtMatch) {
      setPremium(amtMatch[1].replace(/,/g, ''));
      found.push('premium');
    }
    const coverMatch = raw.match(/(\d+)\s*(?:lakh|lac|L)\b/i);
    if (coverMatch) {
      setCoverAmount(String(Number(coverMatch[1]) * 100000));
      found.push('cover amount');
    }
    if (/mumbai/i.test(raw)) {
      setCityBasis('Mumbai (Zone A)');
      found.push('city');
    } else if (/pune/i.test(raw)) {
      setCityBasis('Pune (Zone B)');
      found.push('city');
    }
    if (!insurer && /niva/i.test(raw)) { setInsurer('Niva Bupa'); found.push('insurer'); }
    else if (!insurer && /care/i.test(raw)) { setInsurer('Care Health'); found.push('insurer'); }
    else if (!insurer && /star/i.test(raw)) { setInsurer('Star Health'); found.push('insurer'); }
    else if (!insurer && /acko/i.test(raw)) { setInsurer('ACKO General'); found.push('insurer'); }
    else if (!insurer && /hdfc/i.test(raw)) { setInsurer('HDFC ERGO'); found.push('insurer'); }
    else if (!insurer && /icici/i.test(raw)) { setInsurer('ICICI Lombard'); found.push('insurer'); }
    if (!plan) setPlan('Extracted from forwarded email');
    setExtractNote(
      found.length > 0
        ? `Extracted ${found.join(', ')}. Review values before saving.`
        : 'Could not detect amount or insurer automatically — enter details below.'
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPolicy || !insurer.trim() || !premium) return;
    const newQuote: Quote = {
      id: `q_${Date.now()}`,
      policyId: selectedPolicy.id,
      insurer: insurer.trim(),
      plan: plan.trim() || 'Custom quote',
      sourceKind: 'personal',
      addedVia: addMode,
      sourceDate: '2026-12-23',
      sourceLabel:
        addMode === 'pdf_upload'
          ? `Uploaded quote (${pdfFileName || 'quote.pdf'})`
          : addMode === 'forwarded_email'
          ? 'Forwarded email quote'
          : 'User-entered quote',
      premium: Number(premium),
      coverAmount: Number(coverAmount) || selectedPolicy.coverAmount,
      roomRentLimit: roomRentLimit.trim() || 'Not stated',
      copay: copay.trim() || 'Not stated',
      waitingPeriod: waitingPeriod.trim() || 'Not stated',
      addOns: addOnsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      ageBasis: ageBasis.trim() || 'Not stated',
      cityBasis: cityBasis.trim() || 'Not stated',
    };
    onAddQuote(newQuote);
    setInsurer('');
    setPlan('');
    setPremium('');
    setAddOnsText('');
    setEmailPaste('');
    setPdfFileName('');
    setShowAddForm(false);
  };

  const getDifferenceFlags = (q: Quote, p: Policy): string[] => {
    const flags: string[] = [];
    if (q.coverAmount !== p.coverAmount) {
      flags.push(
        `Different cover amount (${formatINRCompact(q.coverAmount)} vs ${formatINRCompact(p.coverAmount)})`
      );
    }
    const baseCopay =
      p.features.find((f) => /co-?pay|deductible/i.test(f.name))?.value || '';
    const quoteHasCopay = !/^(none|nil|no|0|₹\s*0|not stated)$/i.test(q.copay.trim());
    const baseNoCopay = !baseCopay || /^(none|nil|no|0|0%)$/i.test(baseCopay.trim());
    if (quoteHasCopay && baseNoCopay) {
      flags.push(`Higher co-pay / deductible (${q.copay} vs none on current)`);
    } else if (baseCopay && q.copay.trim() && q.copay.trim().toLowerCase() !== baseCopay.trim().toLowerCase()) {
      flags.push(`Different co-pay / deductible (${q.copay} vs ${baseCopay})`);
    }
    if (p.type === 'health' && /mumbai|zone a/i.test(q.cityBasis)) {
      flags.push('Different city zone (Mumbai Zone A vs Pune)');
    }
    if (q.addOns.length === 0) {
      flags.push('No add-ons listed — check apples-to-apples');
    }
    return flags;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#101828]">
            {t(UI.compareTitle, language)}
          </h1>
          <p className="text-sm text-[#475467] mt-1">
            Side-by-side comparison with quotes you collect. PolicyDesk does not fetch live quotes or rank insurers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={effectivePolicyId}
            onChange={(e) => setSelectedPolicyId(e.target.value)}
            aria-label="Select policy to compare"
            className="px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg max-w-xs"
          >
            {comparablePolicies.map((p) => (
              <option key={p.id} value={p.id}>
                {p.insurer} — {p.plan}
              </option>
            ))}
          </select>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add quote
          </button>
        </div>
      </div>

      {/* Mandatory cancellation warning (Q6) */}
      <div className="bg-[#FFFAEB] border border-[#FEC84B] rounded-xl px-5 py-3.5 flex items-start gap-3">
        <AlertTriangle className="w-4 h-4 text-[#B54708] shrink-0 mt-0.5" />
        <p className="text-sm text-[#101828]">
          <span className="font-semibold">Before switching: </span>
          {t(UI.cancelWarning, language)}
        </p>
      </div>

      {/* Add quote form (Q1: typed, forwarded email, PDF) */}
      {showAddForm && selectedPolicy && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-[#101828]">
              Add a quote for {selectedPolicy.insurer} — {selectedPolicy.plan}
            </h2>
            <div className="inline-flex items-center p-1 bg-[#F2F4F7] rounded-lg">
              {(
                [
                  ['typed', 'Type details'],
                  ['forwarded_email', 'Paste email'],
                  ['pdf_upload', 'Upload PDF'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  type="button"
                  key={mode}
                  onClick={() => setAddMode(mode)}
                  className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    addMode === mode ? 'bg-white text-[#101828] shadow-xs' : 'text-[#475467]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {addMode === 'forwarded_email' && (
            <div className="space-y-2">
              <textarea
                rows={3}
                value={emailPaste}
                onChange={(e) => setEmailPaste(e.target.value)}
                placeholder="Paste forwarded quote email text (e.g., Care Health 15 lakh cover Pune premium Rs 29,800)..."
                className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-lg"
              />
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={parseEmailSnippet}
                  className="text-xs font-medium text-[#1B4D6E] hover:underline cursor-pointer"
                >
                  Extract fields from pasted email
                </button>
                {extractNote && (
                  <span className="text-xs text-[#475467]">{extractNote}</span>
                )}
              </div>
            </div>
          )}

          {addMode === 'pdf_upload' && (
            <label className="block text-xs text-[#475467]">
              Select quote PDF file
              <input
                type="file"
                accept=".pdf,image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setPdfFileName(file.name);
                    if (!insurer) setInsurer(file.name.replace(/\.[^.]+$/, '').split('_')[0]);
                  }
                }}
                className="mt-1 block text-sm"
              />
            </label>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="block text-xs text-[#475467]">
              Insurer *
              <input
                required
                value={insurer}
                onChange={(e) => setInsurer(e.target.value)}
                placeholder="e.g. Care Health"
                className="mt-1 w-full px-3 py-2 text-sm text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="block text-xs text-[#475467]">
              Plan name
              <input
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
                placeholder="e.g. Supreme Floater"
                className="mt-1 w-full px-3 py-2 text-sm text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="block text-xs text-[#475467]">
              Annual premium (INR) *
              <input
                required
                type="number"
                value={premium}
                onChange={(e) => setPremium(e.target.value)}
                placeholder="32000"
                className="mt-1 w-full px-3 py-2 text-sm font-mono text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="block text-xs text-[#475467]">
              Cover amount (INR)
              <input
                type="number"
                value={coverAmount}
                onChange={(e) => setCoverAmount(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm font-mono text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="block text-xs text-[#475467]">
              City basis
              <input
                value={cityBasis}
                onChange={(e) => setCityBasis(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="block text-xs text-[#475467]">
              Age / vehicle basis
              <input
                value={ageBasis}
                onChange={(e) => setAgeBasis(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="block text-xs text-[#475467]">
              Waiting period
              <input
                value={waitingPeriod}
                onChange={(e) => setWaitingPeriod(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
            <label className="block text-xs text-[#475467]">
              Add-ons (comma separated)
              <input
                value={addOnsText}
                onChange={(e) => setAddOnsText(e.target.value)}
                placeholder="Consumables, Restore"
                className="mt-1 w-full px-3 py-2 text-sm text-[#101828] border border-[#D0D5DD] rounded-lg"
              />
            </label>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] cursor-pointer"
            >
              Save quote to comparison
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#475467] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Side-by-side comparison table (Q2, Q3) */}
      {selectedPolicy && (
        <>
          <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-xs">
                  <th className="py-3.5 px-4 font-semibold text-[#475467] w-44">Attribute</th>
                  <th className="py-3.5 px-4 font-semibold text-[#101828]">
                    <div>Current policy</div>
                    <div className="text-sm mt-0.5">{selectedPolicy.insurer}</div>
                    <div className="text-xs font-normal text-[#667085]">{selectedPolicy.plan}</div>
                  </th>
                  {personalQuotes.map((q) => (
                    <th key={q.id} className="py-3.5 px-4 font-semibold text-[#101828] align-top">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-normal text-[#1B4D6E]">
                            Personal quote ({q.sourceLabel})
                          </div>
                          <div className="text-sm mt-0.5">{q.insurer}</div>
                          <div className="text-xs font-normal text-[#667085]">{q.plan}</div>
                        </div>
                        <button
                          onClick={() => onDeleteQuote(q.id)}
                          aria-label={`Remove ${q.insurer} quote`}
                          className="text-[#667085] hover:text-[#B42318] p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC] text-sm">
                <tr>
                  <td className="py-3 px-4 text-xs font-medium text-[#667085]">Annual premium</td>
                  <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#101828]">
                    {formatINR(selectedPolicy.premium, lockScreenPrivacy)}
                  </td>
                  {personalQuotes.map((q) => {
                    const diff = q.premium - selectedPolicy.premium;
                    return (
                      <td key={q.id} className="py-3 px-4 font-mono tabular-nums">
                        <div className="font-semibold text-[#101828]">
                          {formatINR(q.premium, lockScreenPrivacy)}
                        </div>
                        <div
                          className={`text-xs ${
                            diff < 0 ? 'text-[#067647]' : 'text-[#B54708]'
                          }`}
                        >
                          {diff === 0
                            ? 'Same price'
                            : `${diff > 0 ? '+' : ''}${formatINR(diff, lockScreenPrivacy)} vs current`}
                        </div>
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-xs font-medium text-[#667085]">Cover amount</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-[#344054]">
                    {formatINRCompact(selectedPolicy.coverAmount)}
                  </td>
                  {personalQuotes.map((q) => (
                    <td key={q.id} className="py-3 px-4 font-mono tabular-nums text-[#344054]">
                      {formatINRCompact(q.coverAmount)}
                      {q.coverAmount !== selectedPolicy.coverAmount && (
                        <span className="block text-xs font-sans text-[#B54708]">
                          Adjust difference before comparing
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-xs font-medium text-[#667085]">Room rent / limits</td>
                  <td className="py-3 px-4 text-[#344054]">
                    {selectedPolicy.features.find((f) => /room/i.test(f.name))?.value || 'See schedule'}
                  </td>
                  {personalQuotes.map((q) => (
                    <td key={q.id} className="py-3 px-4 text-[#344054]">{q.roomRentLimit}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-xs font-medium text-[#667085]">
                    Compulsory co-pay / deductible
                  </td>
                  <td className="py-3 px-4 text-[#344054]">
                    {selectedPolicy.features.find((f) => /co-?pay|deductible/i.test(f.name))?.value ||
                      'See schedule'}
                  </td>
                  {personalQuotes.map((q) => (
                    <td key={q.id} className="py-3 px-4 text-[#344054]">{q.copay}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-xs font-medium text-[#667085]">Waiting period</td>
                  <td className="py-3 px-4 text-[#344054]">
                    {selectedPolicy.waitingPeriodCompletedYears
                      ? `${selectedPolicy.waitingPeriodCompletedYears} yrs completed`
                      : selectedPolicy.status === 'looks_lapsed'
                      ? 'Lapsed — inspection required'
                      : 'Active'}
                  </td>
                  {personalQuotes.map((q) => (
                    <td key={q.id} className="py-3 px-4 text-[#344054]">{q.waitingPeriod}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-xs font-medium text-[#667085]">City / age basis</td>
                  <td className="py-3 px-4 text-[#344054]">{selectedPolicy.holderName}</td>
                  {personalQuotes.map((q) => (
                    <td key={q.id} className="py-3 px-4 text-[#344054]">
                      <div>{q.cityBasis}</div>
                      <div className="text-xs text-[#667085]">{q.ageBasis}</div>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-xs font-medium text-[#667085]">Add-ons</td>
                  <td className="py-3 px-4 text-xs text-[#475467]">
                    {selectedPolicy.features
                      .filter((f) => f.status === 'present')
                      .map((f) => f.name)
                      .join(', ') || 'Base cover'}
                  </td>
                  {personalQuotes.map((q) => (
                    <td key={q.id} className="py-3 px-4 text-xs text-[#475467]">
                      {q.addOns.join(', ') || 'None listed'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-xs font-medium text-[#667085]">Difference flags</td>
                  <td className="py-3 px-4 text-xs text-[#667085]">Baseline</td>
                  {personalQuotes.map((q) => {
                    const flags = getDifferenceFlags(q, selectedPolicy);
                    return (
                      <td key={q.id} className="py-3 px-4 text-xs">
                        {flags.length === 0 ? (
                          <span className="text-[#067647]">Comparable basis</span>
                        ) : (
                          <ul className="space-y-1 text-[#B54708]">
                            {flags.map((fl) => (
                              <li key={fl}>{fl}</li>
                            ))}
                          </ul>
                        )}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </section>

          {/* What would be lost by switching (Q4) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-2.5">
              <h2 className="text-sm font-semibold text-[#101828]">
                What you could lose by switching
              </h2>
              <ul className="space-y-2 text-sm text-[#475467] list-disc list-inside">
                {selectedPolicy.ncbPercent ? (
                  <li>
                    <strong className="text-[#101828]">No-Claim Bonus:</strong>{' '}
                    {selectedPolicy.ncbPercent}% earned discount (must carry over via certificate; expires {formatDateShort(selectedPolicy.ncbDeadlineDate || '')}).
                  </li>
                ) : null}
                {selectedPolicy.waitingPeriodCompletedYears ? (
                  <li>
                    <strong className="text-[#101828]">Completed waiting periods:</strong>{' '}
                    {selectedPolicy.waitingPeriodCompletedYears} years already completed — only preserved if you apply for official portability 45 days before renewal.
                  </li>
                ) : null}
                <li>
                  <strong className="text-[#101828]">Fresh medical underwriting:</strong>{' '}
                  A new insurer can decline coverage, add loadings, or ask for updated tests/inspection.
                </li>
              </ul>
            </section>

            {/* Bima Sugam context note (Spec page 6) */}
            <section className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#101828]">
                  Bima Sugam (regulator-backed marketplace)
                </h2>
                <a
                  href="https://www.irdai.gov.in/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1B4D6E] hover:underline whitespace-nowrap"
                >
                  Reference <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <p className="text-xs text-[#475467] leading-relaxed">
                Opened in beta on 15 December 2026 for new cars and two-wheelers. Health and term life remain marked "coming soon". PolicyDesk does not rank or sell insurer products.
              </p>
            </section>
          </div>

          {/* Published sample prices kept strictly separate (Q5) */}
          {samplePrices.length > 0 && (
            <section className="bg-[#F2F4F7] border border-[#E4E7EC] rounded-xl p-5 space-y-3">
              <div>
                <h2 className="text-sm font-semibold text-[#101828]">
                  Published sample prices (kept separate from your personal quotes)
                </h2>
                <p className="text-xs text-[#667085] mt-0.5">
                  Indicative rate-card reference only — not a binding quote for your family or vehicle.
                </p>
              </div>
              {samplePrices.map((sp) => (
                <div
                  key={sp.id}
                  className="bg-white border border-[#E4E7EC] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
                >
                  <div>
                    <div className="font-semibold text-[#101828]">{sp.plan}</div>
                    <div className="text-xs text-[#667085]">
                      {sp.sourceLabel} · Dated {formatDateShort(sp.sourceDate)} · {sp.ageBasis}, {sp.cityBasis}
                    </div>
                  </div>
                  <div className="font-mono tabular-nums font-semibold text-[#101828] shrink-0">
                    {formatINR(sp.premium, lockScreenPrivacy)} / yr
                  </div>
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
};
