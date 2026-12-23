import React, { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Info,
  ShieldAlert,
} from 'lucide-react';
import { AppState, CoverageTargets, RuleEvaluation, RuleLevel } from '../types';
import { formatINRCompact } from '../utils/format';
import { resultToneClasses } from '../utils/ruleEngine';
import { LEVEL_LABELS, RESULT_LABELS, UI, t } from '../i18n';

interface MissingCoverViewProps {
  state: AppState;
  rules: RuleEvaluation[];
  onUpdateTargets: (targets: CoverageTargets) => void;
  onResolveRule: (
    ruleId: string,
    kind: 'dismissed' | 'vehicle_sold' | 'covered_elsewhere',
    note: string
  ) => void;
  onReopenRule: (ruleId: string) => void;
}

export const MissingCoverView: React.FC<MissingCoverViewProps> = ({
  state,
  rules,
  onUpdateTargets,
  onResolveRule,
  onReopenRule,
}) => {
  const { language, targets } = state;
  const [expandedId, setExpandedId] = useState<string | null>(
    rules.find((r) => r.level === 'legal' && r.result === 'missing')?.id || null
  );
  const [areaFilter, setAreaFilter] = useState<'all' | RuleEvaluation['area']>('all');

  if (state.role === 'helper') {
    return (
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-10 text-center space-y-2 max-w-2xl mx-auto">
        <h1 className="text-lg font-semibold text-[#101828]">
          Household missing-cover check is hidden for helper accounts
        </h1>
        <p className="text-sm text-[#475467]">
          Accounts helpers only access assigned company vehicle renewals, not family health, life, or income gap analysis.
        </p>
      </div>
    );
  }

  const levels: RuleLevel[] = ['legal', 'important', 'consider'];
  const filteredRules =
    areaFilter === 'all' ? rules : rules.filter((r) => r.area === areaFilter);

  const levelStyles: Record<
    RuleLevel,
    { border: string; heading: string; desc: string; Icon: React.FC<{ className?: string }> }
  > = {
    legal: {
      border: 'border-[#FECDCA]',
      heading: 'text-[#B42318]',
      desc: 'Driving or owning without these breaks the law or regulator mandate. Legal gaps cannot be dismissed — only marked "Vehicle sold" or "Covered elsewhere".',
      Icon: ShieldAlert,
    },
    important: {
      border: 'border-[#FEDF89]',
      heading: 'text-[#B54708]',
      desc: 'A gap that could leave a large hospital bill, uninsured car repair, or lost household income.',
      Icon: AlertTriangle,
    },
    consider: {
      border: 'border-[#E4E7EC]',
      heading: 'text-[#475467]',
      desc: 'Optional protections depending on your circumstances. You can dismiss suggestions until a policy or rule changes.',
      Icon: Info,
    },
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#101828]">
            {t(UI.missingCoverTitle, language)}
          </h1>
          <p className="text-sm text-[#475467] mt-1">
            Legal requirements are strictly separated from suggestions. "Not stated in document" is marked unclear, never missing.
          </p>
          <p className="text-xs text-[#667085] mt-1 font-mono tabular-nums">
            Last reviewed: 15 Dec 2026 · Next review: 15 Mar 2027 · IRDAI &amp; PolicyDesk rule pack
          </p>
        </div>

        <select
          value={areaFilter}
          onChange={(e) => setAreaFilter(e.target.value as 'all' | RuleEvaluation['area'])}
          aria-label="Filter by area"
          className="px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg self-start"
        >
          <option value="all">All areas ({rules.length} rules)</option>
          <option value="Motor">Motor</option>
          <option value="Health">Health</option>
          <option value="Life">Life</option>
          <option value="Income">Income</option>
          <option value="Home">Home</option>
        </select>
      </div>

      {/* User-defined cover targets (C4) */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <h2 className="text-sm font-semibold text-[#101828]">
            Your own cover targets
          </h2>
          <p className="text-xs text-[#475467] mt-0.5">
            PolicyDesk does not pick a product or prescribe a number. Adjust your targets to recalculate gaps live.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-5 shrink-0">
          <label className="block text-xs text-[#475467]">
            Health floater target ({formatINRCompact(targets.healthCoverTarget)})
            <select
              value={targets.healthCoverTarget}
              onChange={(e) =>
                onUpdateTargets({
                  ...targets,
                  healthCoverTarget: Number(e.target.value),
                })
              }
              className="mt-1 block w-40 px-3 py-1.5 text-sm font-mono text-[#101828] bg-white border border-[#D0D5DD] rounded-lg"
            >
              <option value={1000000}>₹10 Lakh</option>
              <option value={1500000}>₹15 Lakh</option>
              <option value={2000000}>₹20 Lakh</option>
              <option value={2500000}>₹25 Lakh</option>
              <option value={5000000}>₹50 Lakh</option>
            </select>
          </label>
          <label className="block text-xs text-[#475467]">
            Term life target ({formatINRCompact(targets.lifeCoverTarget)})
            <select
              value={targets.lifeCoverTarget}
              onChange={(e) =>
                onUpdateTargets({
                  ...targets,
                  lifeCoverTarget: Number(e.target.value),
                })
              }
              className="mt-1 block w-40 px-3 py-1.5 text-sm font-mono text-[#101828] bg-white border border-[#D0D5DD] rounded-lg"
            >
              <option value={10000000}>₹1 Crore</option>
              <option value={15000000}>₹1.5 Crore</option>
              <option value={20000000}>₹2 Crore</option>
              <option value={30000000}>₹3 Crore</option>
            </select>
          </label>
        </div>
      </section>

      {/* Rule sections separated by Level */}
      {levels.map((level) => {
        const group = filteredRules.filter((r) => r.level === level);
        if (group.length === 0) return null;
        const { border, heading, desc, Icon } = levelStyles[level];
        const openCount = group.filter(
          (r) => (r.result === 'missing' || r.result === 'unclear') && !r.resolution
        ).length;

        return (
          <section key={level} className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
              <div className="flex items-center gap-2">
                <Icon className={`w-4 h-4 shrink-0 ${heading}`} />
                <h2 className={`text-base font-semibold ${heading}`}>
                  {t(LEVEL_LABELS[level], language)}
                </h2>
                <span className="text-xs text-[#667085]">
                  · {openCount} open of {group.length}
                </span>
              </div>
              <p className="text-xs text-[#667085] max-w-xl">{desc}</p>
            </div>

            <div className={`bg-white border ${border} rounded-xl divide-y divide-[#E4E7EC]`}>
              {group.map((rule) => {
                const isExpanded = expandedId === rule.id;
                const resolved = rule.resolution;
                return (
                  <div key={rule.id} className="p-4 md:px-5">
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : rule.id)}
                        className="text-left flex-1 min-w-0 space-y-1 cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="text-[#667085]">{rule.area}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              resolved
                                ? 'text-[#667085]'
                                : resultToneClasses(rule.result)
                            }`}
                          >
                            {resolved
                              ? resolved.kind === 'vehicle_sold'
                                ? 'Marked: Vehicle sold'
                                : resolved.kind === 'covered_elsewhere'
                                ? 'Marked: Covered elsewhere'
                                : 'Dismissed'
                              : t(RESULT_LABELS[rule.result], language)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#667085] font-mono">
                            {rule.version} · {rule.effectiveDate}
                          </span>
                        </div>
                        <div
                          className={`text-sm font-semibold ${
                            resolved ? 'text-[#667085] line-through' : 'text-[#101828]'
                          }`}
                        >
                          {rule.title}
                        </div>
                        <div className="text-xs text-[#475467] leading-relaxed">
                          {rule.reason}
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => setExpandedId(isExpanded ? null : rule.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#1B4D6E] hover:underline px-2 py-1 cursor-pointer"
                        >
                          {isExpanded ? 'Hide details' : 'What to ask'}
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-4 pt-4 border-t border-[#F2F4F7] space-y-3 text-xs text-[#344054]">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <div className="font-semibold text-[#101828] mb-1">
                              What could go wrong
                            </div>
                            <p className="text-[#475467] leading-relaxed">
                              {rule.whatCouldGoWrong}
                            </p>
                          </div>
                          <div>
                            <div className="font-semibold text-[#101828] mb-1">
                              What to ask the insurer
                            </div>
                            <p className="text-[#475467] leading-relaxed">
                              {rule.whatToAskInsurer}
                            </p>
                            {rule.deadlineNote && (
                              <p className="text-[#B54708] font-medium mt-1">
                                Deadline: {rule.deadlineNote}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-[#667085]">
                          <div>
                            Document evidence:{' '}
                            <span className="text-[#344054] font-medium">
                              {rule.documentSource}
                            </span>
                            {' · '}Rule source: {rule.ruleSource} ({rule.version}, eff. {rule.effectiveDate})
                          </div>

                          {/* Resolution controls (C6) */}
                          <div className="flex flex-wrap items-center gap-2">
                            {resolved ? (
                              <button
                                onClick={() => onReopenRule(rule.id)}
                                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] cursor-pointer"
                              >
                                Reopen check
                              </button>
                            ) : rule.level === 'legal' && rule.result === 'missing' ? (
                              <>
                                <button
                                  onClick={() =>
                                    onResolveRule(
                                      rule.id,
                                      'vehicle_sold',
                                      'Marked vehicle sold by user.'
                                    )
                                  }
                                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] cursor-pointer"
                                >
                                  {t(UI.vehicleSold, language)}
                                </button>
                                <button
                                  onClick={() =>
                                    onResolveRule(
                                      rule.id,
                                      'covered_elsewhere',
                                      'User confirmed cover exists outside scanned mailboxes.'
                                    )
                                  }
                                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] cursor-pointer"
                                >
                                  {t(UI.coveredElsewhere, language)}
                                </button>
                              </>
                            ) : rule.canDismiss && rule.result !== 'present' ? (
                              <button
                                onClick={() =>
                                  onResolveRule(
                                    rule.id,
                                    'dismissed',
                                    'Dismissed until policy or rule version changes.'
                                  )
                                }
                                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#475467] hover:bg-[#F2F4F7] cursor-pointer"
                              >
                                {t(UI.dismiss, language)}
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
};
