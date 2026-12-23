import { Language, PolicyStatus, RuleLevel, RuleResult } from './types';

export const STATUS_LABELS: Record<PolicyStatus, { en: string; hi: string }> = {
  due_soon: { en: 'Due soon', hi: 'जल्द देय' },
  active: { en: 'Active', hi: 'सक्रिय' },
  looks_lapsed: { en: 'Looks lapsed', hi: 'समाप्त लग रहा है' },
  to_confirm: { en: 'To confirm', hi: 'पुष्टि आवश्यक' },
  no_renewal_needed: { en: 'No renewal needed', hi: 'नवीनीकरण आवश्यक नहीं' },
  cancelled: { en: 'Cancelled', hi: 'रद्द' },
};

export const LEVEL_LABELS: Record<RuleLevel, { en: string; hi: string }> = {
  legal: { en: 'Required by law', hi: 'कानून द्वारा अनिवार्य' },
  important: { en: 'Important', hi: 'महत्वपूर्ण' },
  consider: { en: 'Worth considering', hi: 'विचार योग्य' },
};

export const RESULT_LABELS: Record<RuleResult, { en: string; hi: string }> = {
  present: { en: 'Present', hi: 'मौजूद' },
  missing: { en: 'Missing', hi: 'गायब' },
  unclear: { en: 'Unclear', hi: 'अस्पष्ट' },
  not_applicable: { en: 'Not applicable', hi: 'लागू नहीं' },
};

export const NAV_LABELS = {
  home: { en: 'Home', hi: 'होम' },
  planner: { en: 'Planner', hi: 'प्लानर' },
  review: { en: 'Review', hi: 'समीक्षा' },
  missing_cover: { en: 'Missing cover', hi: 'छूटा हुआ कवर' },
  compare: { en: 'Compare', hi: 'तुलना' },
  family: { en: 'Family & vehicles', hi: 'परिवार और वाहन' },
  mailboxes: { en: 'Mailboxes & privacy', hi: 'मेलबॉक्स और गोपनीयता' },
};

export const ROLE_LABELS = {
  owner: { en: 'Account owner', hi: 'खाता स्वामी' },
  family: { en: 'Family member', hi: 'परिवार सदस्य' },
  helper: { en: 'Helper (accounts)', hi: 'सहायक (लेखा)' },
};

export const EMAIL_CATEGORY_LABELS: Record<string, { en: string; hi: string }> = {
  policy_issued: { en: 'Policy issued', hi: 'पॉलिसी जारी' },
  premium_due: { en: 'Premium due', hi: 'प्रीमियम देय' },
  payment_received: { en: 'Payment received', hi: 'भुगतान प्राप्त' },
  payment_failed: { en: 'Payment failed', hi: 'भुगतान विफल' },
  statement: { en: 'Statement', hi: 'विवरण' },
  quote: { en: 'Quote', hi: 'कोटेशन' },
  cancellation: { en: 'Cancellation', hi: 'रद्दीकरण' },
  marketing: { en: 'Marketing', hi: 'प्रचार ईमेल' },
};

export const t = (entry: { en: string; hi: string }, lang: Language): string => entry[lang];

export const UI = {
  addPolicy: { en: 'Add policy', hi: 'पॉलिसी जोड़ें' },
  nextDue: { en: 'Next due', hi: 'अगला देय' },
  lapsedItems: { en: 'Looks lapsed', hi: 'समाप्त लग रहे हैं' },
  legalGaps: { en: 'Legal gaps', hi: 'कानूनी कमी' },
  total12m: { en: '12-month total', hi: '12 महीने का कुल' },
  reviewQueue: { en: 'Items to confirm', hi: 'पुष्टि के लिए आइटम' },
  whatWasSearched: { en: 'What was searched', hi: 'क्या खोजा गया' },
  neverFullList: {
    en: 'This is not guaranteed to be a complete list. Policies never emailed must be added manually.',
    hi: 'यह पूर्ण सूची होने की गारंटी नहीं है। जो पॉलिसी ईमेल नहीं हुई उसे मैन्युअल रूप से जोड़ें।',
  },
  exportExcel: { en: 'Export CSV (Excel)', hi: 'Excel CSV निर्यात' },
  exportCalendar: { en: 'Add to calendar (.ics)', hi: 'कैलेंडर में जोड़ें (.ics)' },
  markRenewed: { en: 'Mark as renewed', hi: 'नवीनीकृत चिह्नित करें' },
  confirm: { en: 'Confirm', hi: 'पुष्टि करें' },
  edit: { en: 'Edit', hi: 'संपादित करें' },
  reject: { en: 'Reject', hi: 'अस्वीकार करें' },
  dismiss: { en: 'Dismiss', hi: 'हटाएं' },
  vehicleSold: { en: 'Vehicle sold', hi: 'वाहन बिक गया' },
  coveredElsewhere: { en: 'Covered elsewhere', hi: 'अन्यत्र कवर है' },
  includeEstimates: { en: 'Include estimated renewals', hi: 'अनुमानित नवीनीकरण शामिल करें' },
  offlineEmergency: { en: 'Offline emergency sheet', hi: 'ऑफ़लाइन आपातकालीन सूची' },
  privacyMode: { en: 'Hide sensitive lock-screen details', hi: 'लॉक-स्क्रीन पर संवेदनशील विवरण छुपाएं' },
  demoNotice: {
    en: 'Connected to Gmail (read-only) & Google Calendar. Confirmed policies are saved to your account database.',
    hi: 'Gmail (केवल-पठन) और Google कैलेंडर से कनेक्टेड। पुष्ट पॉलिसियाँ आपके खाता डेटाबेस में सहेजी जाती हैं।',
  },
  cancelWarning: {
    en: 'Never cancel an existing policy before the new policy is officially issued.',
    hi: 'नई पॉलिसी आधिकारिक रूप से जारी होने से पहले कभी भी पुरानी पॉलिसी रद्द न करें।',
  },
  emptyTitle: {
    en: 'No policies found in 2 mailboxes since Dec 2021',
    hi: 'दिसंबर 2021 से 2 मेलबॉक्स में कोई पॉलिसी नहीं मिली',
  },
  emptySubtitle: {
    en: 'Add a policy manually, upload a PDF or photo, or connect another Gmail account.',
    hi: 'पॉलिसी मैन्युअल रूप से जोड़ें, PDF या फोटो अपलोड करें, या दूसरा Gmail खाता जोड़ें।',
  },
  connectMailbox: { en: 'Connect mailbox', hi: 'मेलबॉक्स जोड़ें' },
  reconnect: { en: 'Reconnect', hi: 'पुनः कनेक्ट करें' },
  disconnect: { en: 'Disconnect', hi: 'डिस्कनेक्ट करें' },
  largeText: { en: 'Larger text', hi: 'बड़ा टेक्स्ट' },
  resetDemo: { en: 'Reset demo data', hi: 'डेमो डेटा रीसेट करें' },
  back: { en: 'Back', hi: 'वापस' },
  upcomingRenewals: { en: 'Upcoming renewals', hi: 'आगामी नवीनीकरण' },
  fullPlanner: { en: 'Full planner', hi: 'पूरा प्लानर' },
  openReviewQueue: { en: 'Open review queue', hi: 'समीक्षा कतार खोलें' },
  needsHumanCheck: { en: 'Needs human check', hi: 'मानवीय जांच आवश्यक' },
  plannerTitle: { en: 'Renewal planner', hi: 'नवीनीकरण प्लानर' },
  plannerSubtitle: {
    en: 'All policies by due date, status, grace period, and 12-month cashflow totals.',
    hi: 'देय तिथि, स्थिति, छूट अवधि और 12-महीने के कुल के साथ सभी पॉलिसियाँ।',
  },
  reviewTitle: { en: 'Review queue', hi: 'समीक्षा कतार' },
  missingCoverTitle: { en: 'Missing-cover check', hi: 'छूटा हुआ कवर जांच' },
  compareTitle: { en: 'Compare quotes', hi: 'कोटेशन तुलना' },
  familyTitle: { en: 'Family & vehicles', hi: 'परिवार और वाहन' },
  mailboxesTitle: { en: 'Mailboxes & privacy', hi: 'मेलबॉक्स और गोपनीयता' },
  bulkConfirmHigh: { en: 'Confirm all high-confidence', hi: 'सभी उच्च-विश्वास की पुष्टि करें' },
  coveredPeople: { en: 'Covered people & vehicle', hi: 'कवर किए गए लोग और वाहन' },
  planFeatures: { en: 'Plan features & clauses', hi: 'पॉलिसी सुविधाएँ और शर्तें' },
  coverageOverview: { en: 'Coverage check overview', hi: 'कवर जांच सारांश' },
};
