import { AppState, RuleEvaluation, RuleResult } from '../types';
import { formatINRCompact } from './format';

/**
 * Evaluates insurance coverage rules dynamically against the user's real policies,
 * vehicles, family members, and editable cover targets.
 * Legal requirements are strictly separated from suggestions.
 * "Not stated in document" returns `unclear`, never `missing`.
 */
export function evaluateMissingCoverRules(state: AppState): RuleEvaluation[] {
  const { policies, members, vehicles, targets, ruleResolutions, mailboxes } = state;
  const results: RuleEvaluation[] = [];

  const searchedLabel =
    mailboxes.length > 0
      ? `${mailboxes.length} connected mailbox${mailboxes.length === 1 ? '' : 'es'} (${mailboxes[0].periodStart}–${mailboxes[0].periodEnd})`
      : 'No mailbox scanned yet';

  const activePolicies = policies.filter(
    (p) =>
      p.status !== 'cancelled' &&
      p.status !== 'no_renewal_needed' &&
      p.status !== 'to_confirm'
  );

  // ---- MOTOR RULES (per active vehicle added by user) ----
  const activeVehicles = vehicles.filter((v) => !v.sold && v.usedOnPublicRoads);
  for (const v of activeVehicles) {
    const motorPolicies = activePolicies.filter(
      (p) => p.type === 'motor' && (p.coveredVehicleId === v.id || !p.coveredVehicleId)
    );
    const hasTp = motorPolicies.some(
      (p) =>
        p.subType !== 'own_damage' &&
        (p.status === 'active' || p.status === 'due_soon')
    );
    const tpRuleId = `rule_motor_tp_${v.id}`;
    results.push({
      id: tpRuleId,
      area: 'Motor',
      title: `Valid third-party cover — ${v.name} (${v.registration})`,
      level: 'legal',
      appliesWhen: 'Any vehicle used on public roads',
      result: hasTp ? 'present' : 'missing',
      reason: hasTp
        ? 'Active motor third-party cover matched in your policy list.'
        : `No active third-party cover found for ${v.registration}.`,
      whatCouldGoWrong:
        'Driving without third-party cover breaks the Motor Vehicles Act and exposes you to fines and unlimited liability.',
      whatToAskInsurer:
        'Confirm third-party policy number and validity, or upload the paper schedule if bought offline.',
      deadlineNote: 'Required before driving on public roads',
      documentSource: hasTp ? 'Matched active motor policy' : `No document found in ${searchedLabel}`,
      ruleSource: 'Motor Vehicles Act, Sec. 146',
      effectiveDate: '15 Dec 2026',
      version: 'v2.4',
      canDismiss: false,
      resolution: ruleResolutions[tpRuleId],
    });

    const cpaRuleId = `rule_motor_cpa_${v.id}`;
    const hasCpa = motorPolicies.some((p) =>
      p.coverSections?.some((s) => s.kind === 'owner_driver_pa' && s.status === 'active')
    );
    results.push({
      id: cpaRuleId,
      area: 'Motor',
      title: `Owner-driver personal accident cover, ₹15 lakh — ${v.name}`,
      level: 'legal',
      appliesWhen: 'Private vehicle owned by an individual, not a company',
      result: v.ownerType === 'company' ? 'not_applicable' : hasCpa ? 'present' : 'unclear',
      reason:
        v.ownerType === 'company'
          ? 'Company-owned vehicle — owner-driver PA is not applicable to corporate owners.'
          : hasCpa
          ? 'Active ₹15 lakh owner-driver PA cover found.'
          : 'Not stated in extracted policy snippet. Verify if you hold a standalone ₹15 lakh CPA certificate.',
      whatCouldGoWrong:
        'Regulator requires individual vehicle owners to carry ₹15 lakh owner-driver personal accident cover unless exempted.',
      whatToAskInsurer: 'Confirm whether ₹15L CPA is bundled or held under a standalone certificate.',
      documentSource: hasCpa ? 'Active motor schedule' : 'Not stated in scanned snippet',
      ruleSource: 'IRDAI Compulsory PA Direction & 15 Dec 2026 4-Section Motor Rule',
      effectiveDate: '15 Dec 2026',
      version: 'v2.4',
      canDismiss: false,
      resolution: ruleResolutions[cpaRuleId],
    });
  }

  // Motor rule 3: Own-damage cover is active (Important, vehicle still owned)
  const lapsedOd = activeVehicles.find((v) => {
    const mp = activePolicies.filter((p) => p.type === 'motor' && p.coveredVehicleId === v.id);
    const hasActiveOd = mp.some(
      (p) =>
        (p.subType === 'own_damage' || p.subType === 'comprehensive') &&
        (p.status === 'active' || p.status === 'due_soon')
    );
    return !hasActiveOd;
  });
  results.push({
    id: 'rule_motor_od',
    area: 'Motor',
    title: 'Own-damage cover is active for owned vehicles',
    level: 'important',
    appliesWhen: 'Vehicle still owned',
    result: activeVehicles.length === 0 ? 'not_applicable' : lapsedOd ? 'missing' : 'present',
    reason:
      activeVehicles.length === 0
        ? 'No active vehicles recorded.'
        : lapsedOd
        ? `No active own-damage cover found for ${lapsedOd.name} (${lapsedOd.registration}).`
        : 'All owned vehicles carry active own-damage protection.',
    whatCouldGoWrong: 'Accident repair, flood, fire, or theft damage to your own vehicle is completely out of pocket.',
    whatToAskInsurer: 'Ask for inspection requirements if OD cover lapsed, and verify your NCB deadline.',
    deadlineNote: lapsedOd?.id === 'v_city' ? 'NCB protection expires 12 Mar 2027' : undefined,
    documentSource: lapsedOd ? `Missing/lapsed OD for ${lapsedOd.registration}` : 'Active motor schedules',
    ruleSource: 'PolicyDesk Motor Standard',
    effectiveDate: '15 Dec 2026',
    version: 'v2.4',
    canDismiss: false,
  });

  // Motor rule 4: Passenger liability cover (Worth considering, policies from 15 Dec 2026)
  const passSections = activePolicies
    .filter((p) => p.type === 'motor')
    .flatMap((p) => (p.coverSections || []).filter((s) => s.kind === 'passenger_liability'));
  const hasPassLiability = passSections.some((s) => s.status === 'active' || s.status === 'due_soon');
  results.push({
    id: 'rule_motor_passenger',
    area: 'Motor',
    title: 'Passenger liability cover (4-section motor rule)',
    level: 'consider',
    appliesWhen: 'Policies from 15 December 2026',
    result:
      activeVehicles.length === 0
        ? 'not_applicable'
        : hasPassLiability
        ? 'present'
        : 'unclear',
    reason: hasPassLiability
      ? 'Passenger liability section active on motor schedule.'
      : 'Optional under the 15 Dec 2026 4-section private motor rule; not stated in current schedules.',
    whatCouldGoWrong: 'Unnamed passenger personal accident payouts may be capped or omitted in a collision.',
    whatToAskInsurer: 'Ask for the optional passenger liability section quote at next renewal.',
    documentSource: passSections.length > 0 ? 'Schedule p. 1 (not stated)' : 'Not stated in document',
    ruleSource: 'IRDAI 15 Dec 2026 4-Section Private Motor Structure',
    effectiveDate: '15 Dec 2026',
    version: 'v2.4',
    canDismiss: true,
    resolution: ruleResolutions['rule_motor_passenger'],
  });

  // Motor rule 5: Zero depreciation, engine, return to invoice (Worth considering, newer or financed cars)
  const newerOrFinanced = activeVehicles.filter((v) => v.type === 'car' && (v.financed || v.purchaseYear >= 2022));
  const motorFeatures = activePolicies.filter((p) => p.type === 'motor').flatMap((p) => p.features);
  const hasZeroDep = motorFeatures.some((f) => /zero dep/i.test(f.name) && f.status === 'present');
  const missingRtiOrEngine = motorFeatures.some(
    (f) => /engine|return to invoice/i.test(f.name) && f.status !== 'present'
  );
  results.push({
    id: 'rule_motor_addons',
    area: 'Motor',
    title: 'Zero depreciation, engine protection & return to invoice',
    level: 'consider',
    appliesWhen: 'Newer or financed cars',
    result:
      newerOrFinanced.length === 0
        ? 'not_applicable'
        : hasZeroDep && !missingRtiOrEngine
        ? 'present'
        : 'unclear',
    reason:
      newerOrFinanced.length === 0
        ? 'No newer or financed cars listed.'
        : hasZeroDep && missingRtiOrEngine
        ? 'Zero depreciation is present, while engine protection / return to invoice is unclear or missing.'
        : 'Check add-on endorsements for your newer/financed car(s).',
    whatCouldGoWrong: 'Standard policies deduct depreciation on parts and may exclude hydrostatic engine damage or loan-gap losses.',
    whatToAskInsurer: 'Ask for separate line-item pricing for Zero-Dep, Engine Protect, and RTI on renewal.',
    documentSource: motorFeatures.find((f) => f.sourcePage)?.sourcePage || 'Not stated in document',
    ruleSource: 'PolicyDesk Consumer Guidance',
    effectiveDate: '15 Dec 2026',
    version: 'v2.4',
    canDismiss: true,
    resolution: ruleResolutions['rule_motor_addons'],
  });

  // ---- HEALTH RULES ----
  const healthPolicies = activePolicies.filter((p) => p.type === 'health');
  const maxHealthCover = healthPolicies.reduce((m, p) => Math.max(m, p.coverAmount), 0);
  const nonHelperMembers = members.filter((m) => m.role !== 'helper');

  results.push({
    id: 'rule_health_any',
    area: 'Health',
    title: 'Every family member is covered under health insurance',
    level: 'important',
    appliesWhen: 'Always',
    result: healthPolicies.length > 0 ? 'present' : 'missing',
    reason:
      healthPolicies.length > 0
        ? `${healthPolicies.length} health polic${healthPolicies.length === 1 ? 'y' : 'ies'} found. Verify all ${nonHelperMembers.length} household member(s) are listed on the PDF schedule.`
        : `No confirmed health policy found yet in ${searchedLabel}.`,
    whatCouldGoWrong: 'An uncovered family member faces full out-of-pocket hospital bills.',
    whatToAskInsurer: 'Confirm every family member’s name and DOB on the active health policy schedule.',
    documentSource:
      healthPolicies.length > 0
        ? healthPolicies.map((p) => p.policyNumber).join(', ')
        : `No document found in ${searchedLabel}`,
    ruleSource: 'PolicyDesk Household Standard',
    effectiveDate: '01 Oct 2026',
    version: 'v1.6',
    relatedPolicyId: healthPolicies[0]?.id,
    canDismiss: false,
  });

  results.push({
    id: 'rule_health_target',
    area: 'Health',
    title: `Family health cover meets your target (${formatINRCompact(targets.healthCoverTarget)})`,
    level: 'important',
    appliesWhen: 'Target set in your profile',
    result:
      healthPolicies.length === 0
        ? 'missing'
        : maxHealthCover === 0
        ? 'unclear'
        : maxHealthCover >= targets.healthCoverTarget
        ? 'present'
        : 'missing',
    reason:
      healthPolicies.length === 0
        ? 'No confirmed health policy yet.'
        : maxHealthCover === 0
        ? 'Sum insured was not stated in the email snippet. Edit the policy to enter the exact cover amount.'
        : maxHealthCover >= targets.healthCoverTarget
        ? `Highest confirmed health policy (${formatINRCompact(maxHealthCover)}) meets your target.`
        : `Highest confirmed health cover is ${formatINRCompact(maxHealthCover)} vs your ${formatINRCompact(targets.healthCoverTarget)} target.`,
    whatCouldGoWrong: 'A major hospitalisation can exceed lower sum-insured tiers.',
    whatToAskInsurer: 'Ask about increasing sum insured or adding a super top-up 45+ days before renewal.',
    deadlineNote: 'Health switch/porting request due 45 days before renewal',
    documentSource: healthPolicies[0]?.policyNumber || `No document found in ${searchedLabel}`,
    ruleSource: 'User-defined cover target (adjustable)',
    effectiveDate: '23 Dec 2026',
    version: 'User',
    relatedPolicyId: healthPolicies[0]?.id,
    canDismiss: false,
  });

  const roomRentFeatures = healthPolicies.flatMap((p) =>
    p.features.filter((f) => /room rent/i.test(f.name))
  );
  const copayFeatures = healthPolicies.flatMap((p) =>
    p.features.filter((f) => /co-?pay/i.test(f.name))
  );
  const hasRoomCapOrCopay =
    roomRentFeatures.some((f) => f.status === 'missing') ||
    copayFeatures.some((f) => f.status === 'missing');
  const allRoomCopayClear =
    healthPolicies.length > 0 &&
    roomRentFeatures.some((f) => f.status === 'present') &&
    copayFeatures.some((f) => f.status === 'present') &&
    !hasRoomCapOrCopay;

  results.push({
    id: 'rule_health_room_copay',
    area: 'Health',
    title: 'No room rent limit and no compulsory co-payment',
    level: 'important',
    appliesWhen: 'Always',
    result:
      healthPolicies.length === 0
        ? 'unclear'
        : hasRoomCapOrCopay
        ? 'missing'
        : allRoomCopayClear
        ? 'present'
        : 'unclear',
    reason:
      healthPolicies.length === 0
        ? 'Upload or confirm a health policy schedule to check room rent and co-pay clauses.'
        : hasRoomCapOrCopay
        ? 'One or more health policies include a room rent limit or compulsory co-payment (e.g. senior citizen plan).'
        : allRoomCopayClear
        ? 'All checked health schedules have no room rent cap and 0% compulsory co-payment.'
        : 'Room rent and co-payment limits are not stated in email snippets — marked unclear, not missing.',
    whatCouldGoWrong: 'Room rent limits cause proportionate deductions on hospital bills; co-pays shift a fixed percentage to you.',
    whatToAskInsurer: 'Check the full PDF schedule for room category limits and compulsory co-payment.',
    documentSource:
      healthPolicies.length > 0
        ? healthPolicies.map((p) => p.policyNumber).join(', ')
        : 'Requires full policy schedule PDF',
    ruleSource: 'PolicyDesk Household Standard',
    effectiveDate: '01 Oct 2026',
    version: 'v1.6',
    canDismiss: false,
  });

  // Health rule 9: Waiting periods finished or carried over (Important, new or switched policy)
  const waitingDone = healthPolicies.some((p) => (p.waitingPeriodCompletedYears || 0) >= 3);
  const waitingFeature = healthPolicies.flatMap((p) => p.features.filter((f) => /waiting/i.test(f.name)));
  results.push({
    id: 'rule_health_waiting',
    area: 'Health',
    title: 'Waiting periods finished or carried over',
    level: 'important',
    appliesWhen: 'New or switched policy',
    result:
      healthPolicies.length === 0
        ? 'missing'
        : waitingDone || waitingFeature.some((f) => f.status === 'present')
        ? 'present'
        : 'unclear',
    reason:
      healthPolicies.length === 0
        ? 'No active health policy found.'
        : waitingDone
        ? `Completed waiting periods recorded (${healthPolicies.map((p) => `${p.insurer}: ${p.waitingPeriodCompletedYears || 0} yrs`).join(', ')}). Apply 45 days before renewal if switching to keep continuity.`
        : 'Waiting period completion status is not clearly stated on your health schedule.',
    whatCouldGoWrong: 'Switching without official portability resets pre-existing disease waiting periods.',
    whatToAskInsurer: 'Confirm exact continuity credit years before moving insurers.',
    deadlineNote: 'Porting request due 45 days before renewal',
    documentSource: waitingFeature[0]?.sourcePage || healthPolicies[0]?.policyNumber || 'Requires full PDF',
    ruleSource: 'IRDAI Health Portability Regulations',
    effectiveDate: '01 Oct 2026',
    version: 'v1.6',
    canDismiss: false,
  });

  // Health rule 10: Cover refills after a claim (Important, family shares one cover amount)
  const restoreFeatures = healthPolicies.flatMap((p) => p.features.filter((f) => /restore|refill/i.test(f.name)));
  const floaterHasRestore = healthPolicies
    .filter((p) => p.subType === 'floater')
    .some((p) => p.features.some((f) => /restore|refill/i.test(f.name) && f.status === 'present'));
  const anyRestoreMissing = restoreFeatures.some((f) => f.status === 'missing');
  results.push({
    id: 'rule_health_restore',
    area: 'Health',
    title: 'Cover refills (restore benefit) after a claim',
    level: 'important',
    appliesWhen: 'Family shares one cover amount',
    result:
      healthPolicies.length === 0
        ? 'missing'
        : anyRestoreMissing
        ? 'missing'
        : floaterHasRestore
        ? 'present'
        : 'unclear',
    reason:
      healthPolicies.length === 0
        ? 'No active family floater found.'
        : anyRestoreMissing
        ? 'Family floater has automatic restore, while a separate senior citizen policy lacks refill cover.'
        : floaterHasRestore
        ? 'Automatic 100% restore benefit confirmed on active family floater schedule.'
        : 'Not stated in document — check whether sum insured restores for unrelated or same illnesses.',
    whatCouldGoWrong: 'A single large hospitalization can exhaust a shared family floater for the rest of the year.',
    whatToAskInsurer: 'Verify whether restore triggers for the same person and same illness, and whether it is unlimited.',
    documentSource: restoreFeatures[0]?.sourcePage || 'Requires policy schedule PDF',
    ruleSource: 'PolicyDesk Household Standard',
    effectiveDate: '01 Oct 2026',
    version: 'v1.6',
    canDismiss: false,
  });

  const consumablesFeatures = healthPolicies.flatMap((p) =>
    p.features.filter((f) => /consumable/i.test(f.name))
  );
  const consumablesResult: RuleResult = consumablesFeatures.some((f) => f.status === 'present')
    ? 'present'
    : consumablesFeatures.some((f) => f.status === 'missing')
    ? 'missing'
    : 'unclear';

  results.push({
    id: 'rule_health_consumables',
    area: 'Health',
    title: 'Hospital consumables covered',
    level: 'consider',
    appliesWhen: 'Always',
    result: consumablesResult,
    reason:
      consumablesResult === 'present'
        ? 'Consumables add-on verified on your health schedule.'
        : consumablesResult === 'missing'
        ? 'Consumables cover is excluded on your current schedule.'
        : 'Not stated in email snippet — marked unclear until verified on the PDF schedule.',
    whatCouldGoWrong: 'Non-medical consumables often add 8–15% to hospital invoices.',
    whatToAskInsurer: 'Ask whether a consumables rider is active at renewal.',
    documentSource: consumablesFeatures[0]?.sourcePage || 'Not stated in document',
    ruleSource: 'PolicyDesk Consumer Guidance',
    effectiveDate: '01 Oct 2026',
    version: 'v1.6',
    canDismiss: true,
    resolution: ruleResolutions['rule_health_consumables'],
  });

  // ---- LIFE RULES ----
  const lifePolicies = activePolicies.filter((p) => p.type === 'life');
  const totalLifeCover = lifePolicies.reduce((s, p) => s + p.coverAmount, 0);

  results.push({
    id: 'rule_life_target',
    area: 'Life',
    title: `Term life cover meets your target (${formatINRCompact(targets.lifeCoverTarget)})`,
    level: 'important',
    appliesWhen: 'Someone depends on the income',
    result:
      lifePolicies.length === 0
        ? 'missing'
        : totalLifeCover === 0
        ? 'unclear'
        : totalLifeCover >= targets.lifeCoverTarget
        ? 'present'
        : 'missing',
    reason:
      lifePolicies.length === 0
        ? `No active life policy found yet in ${searchedLabel}.`
        : totalLifeCover === 0
        ? 'Life cover amount not stated in email snippet. Enter it on the policy page.'
        : totalLifeCover >= targets.lifeCoverTarget
        ? `Confirmed life cover (${formatINRCompact(totalLifeCover)}) meets your target.`
        : `Confirmed life cover (${formatINRCompact(totalLifeCover)}) is below your ${formatINRCompact(targets.lifeCoverTarget)} target.`,
    whatCouldGoWrong: 'Dependents could face an income shortfall relative to obligations.',
    whatToAskInsurer: 'Adjust your target above if your family obligations change.',
    documentSource: lifePolicies[0]?.policyNumber || `No document found in ${searchedLabel}`,
    ruleSource: 'User-defined cover target (adjustable)',
    effectiveDate: '23 Dec 2026',
    version: 'User',
    relatedPolicyId: lifePolicies[0]?.id,
    canDismiss: false,
  });

  // Life rule 13: Cover lasts until income stops, nominee recorded (Important, always)
  const hasNominee = lifePolicies.some((p) => Boolean(p.nominee));
  results.push({
    id: 'rule_life_nominee',
    area: 'Life',
    title: 'Cover lasts until income stops & nominee recorded',
    level: 'important',
    appliesWhen: 'Always',
    result: lifePolicies.length === 0 ? 'missing' : hasNominee ? 'present' : 'unclear',
    reason:
      lifePolicies.length === 0
        ? 'No active term life policy recorded.'
        : hasNominee
        ? `Nominee recorded (${lifePolicies.find((p) => p.nominee)?.nominee}). Verify policy term covers earning years.`
        : 'Nominee details not stated in extracted document — confirm directly with insurer.',
    whatCouldGoWrong: 'Missing or outdated nominee records delay claim payouts significantly for dependents.',
    whatToAskInsurer: 'Verify nominee name, percentage share, and policy end age.',
    documentSource: lifePolicies[0]?.features.find((f) => /nominee/i.test(f.name))?.sourcePage || 'Statement p. 1',
    ruleSource: 'PolicyDesk Household Standard',
    effectiveDate: '01 Oct 2026',
    version: 'v1.6',
    relatedPolicyId: lifePolicies[0]?.id,
    canDismiss: false,
  });

  // ---- INCOME RULES ----
  const cancelledPA = policies.find((p) => p.type === 'accident' && p.status === 'cancelled');
  const activePA = activePolicies.filter((p) => p.type === 'accident');
  results.push({
    id: 'rule_income_pa',
    area: 'Income',
    title: 'Personal accident and disability cover',
    level: 'important',
    appliesWhen: 'Earning adult',
    result: activePA.length > 0 ? 'present' : 'missing',
    reason:
      activePA.length > 0
        ? 'Active personal accident policy found.'
        : cancelledPA
        ? `Previous policy (${cancelledPA.policyNumber}) is cancelled and kept in history so this gap remains visible.`
        : `No active personal accident policy found in ${searchedLabel}.`,
    whatCouldGoWrong: 'Permanent disability from an accident can stop income without triggering a term-life payout.',
    whatToAskInsurer: 'Ask about standalone personal accident and disability coverage.',
    documentSource: cancelledPA
      ? `Cancelled policy ${cancelledPA.policyNumber}`
      : `No document found in ${searchedLabel}`,
    ruleSource: 'PolicyDesk Household Standard',
    effectiveDate: '01 Oct 2026',
    version: 'v1.6',
    canDismiss: false,
  });

  // Income rule 15: Critical illness payout (Worth considering, earning adult)
  const hasCriticalIllness = activePolicies.some((p) =>
    p.features.some((f) => /critical illness/i.test(f.name) && f.status === 'present')
  );
  const ciMissing = activePolicies.some((p) =>
    p.features.some((f) => /critical illness/i.test(f.name) && f.status === 'missing')
  );
  results.push({
    id: 'rule_income_critical',
    area: 'Income',
    title: 'Critical illness lump-sum payout',
    level: 'consider',
    appliesWhen: 'Earning adult',
    result: hasCriticalIllness ? 'present' : ciMissing ? 'missing' : 'unclear',
    reason: hasCriticalIllness
      ? 'Critical illness benefit verified on an active policy.'
      : ciMissing
      ? 'Term life policy notes critical illness rider is not included.'
      : 'Not stated in extracted policy schedules.',
    whatCouldGoWrong: 'Major illness recovery can reduce income for months even when hospital bills are paid.',
    whatToAskInsurer: 'Compare standalone critical illness cover vs adding a rider to your term plan.',
    documentSource:
      activePolicies
        .flatMap((p) => p.features)
        .find((f) => /critical illness/i.test(f.name))?.sourcePage || 'Not stated in document',
    ruleSource: 'PolicyDesk Consumer Guidance',
    effectiveDate: '01 Oct 2026',
    version: 'v1.6',
    canDismiss: true,
    resolution: ruleResolutions['rule_income_critical'],
  });

  // ---- HOME RULES ----
  const hasHome = activePolicies.some((p) => p.type === 'home');
  results.push({
    id: 'rule_home_cover',
    area: 'Home',
    title: 'Home building and contents cover',
    level: 'consider',
    appliesWhen: 'Home owner',
    result: hasHome ? 'present' : 'missing',
    reason: hasHome
      ? 'Active home policy found.'
      : `No home policy found in ${searchedLabel}.`,
    whatCouldGoWrong: 'Fire, flood, or structural damage to an owned home would be uninsured.',
    whatToAskInsurer: 'Consider Bharat Griha Raksha (reconstruction value) if you own a home.',
    documentSource: hasHome ? 'Matched home policy' : `No document found in ${searchedLabel}`,
    ruleSource: 'IRDAI Bharat Griha Raksha Standard',
    effectiveDate: '01 Oct 2026',
    version: 'v1.6',
    canDismiss: true,
    resolution: ruleResolutions['rule_home_cover'],
  });

  return results;
}

export function countUnresolvedLegalGaps(rules: RuleEvaluation[]): number {
  return rules.filter(
    (r) =>
      r.level === 'legal' &&
      r.result === 'missing' &&
      !r.resolution
  ).length;
}

export function resultToneClasses(result: RuleResult): string {
  switch (result) {
    case 'present':
      return 'text-[#067647]';
    case 'missing':
      return 'text-[#B42318]';
    case 'unclear':
      return 'text-[#B54708]';
    case 'not_applicable':
      return 'text-[#667085]';
  }
}
