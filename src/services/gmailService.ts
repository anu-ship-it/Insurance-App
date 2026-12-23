import {
  ConfidenceLevel,
  EmailCategory,
  EmailRecord,
  Policy,
  PolicyStatus,
  PolicyType,
  ReviewItem,
} from '../types';

export class GmailAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'GmailAuthError';
    this.status = status;
  }
}

export interface GmailProfile {
  emailAddress: string;
  messagesTotal: number;
  threadsTotal: number;
}

export interface GmailScanResult {
  profile: GmailProfile;
  periodStartLabel: string;
  periodEndLabel: string;
  emailsScanned: number;
  insuranceEmailsFound: number;
  categoryCounts: Partial<Record<EmailCategory, number>>;
  extractedReviewItems: ReviewItem[];
  matchedEmails: EmailRecord[];
  autoDraftPolicies: Policy[];
}

const KNOWN_INSURERS = [
  'HDFC ERGO',
  'HDFC Life',
  'ICICI Lombard',
  'ICICI Prudential',
  'Bajaj Allianz',
  'Star Health',
  'Care Health',
  'Niva Bupa',
  'Tata AIG',
  'Tata AIA',
  'ACKO',
  'Digit',
  'Go Digit',
  'New India Assurance',
  'Oriental Insurance',
  'United India',
  'National Insurance',
  'SBI General',
  'SBI Life',
  'LIC',
  'Max Life',
  'Max Bupa',
  'Kotak General',
  'Kotak Life',
  'Reliance General',
  'ManipalCigna',
  'Aditya Birla',
  'Chola MS',
  'Royal Sundaram',
  'Future Generali',
  'IFFCO Tokio',
  'Zurich Kotak',
  'Liberty General',
  'Magma HDI',
  'Policybazaar',
];

const EMERGENCY_PHONES: Record<string, string> = {
  'HDFC ERGO': '1800-2700-700',
  'HDFC Life': '1800-266-9777',
  'ICICI Lombard': '1800-2666',
  'Bajaj Allianz': '1800-209-5858',
  'Star Health': '1800-425-2255',
  'Tata AIG': '1800-266-7780',
  'New India Assurance': '1800-209-1415',
  'Care Health': '1800-102-4488',
  'Niva Bupa': '1860-500-8888',
  'ACKO': '1800-266-2256',
};

const INSURANCE_QUERY_TERMS = [
  'insurance',
  'policy',
  'renewal',
  'premium',
  '"sum insured"',
  '"third party"',
  '"own damage"',
  '"no claim bonus"',
  '"term life"',
  'mediclaim',
  'floater',
  'endorsement',
  '"HDFC ERGO"',
  '"ICICI Lombard"',
  '"Bajaj Allianz"',
  '"Star Health"',
  '"Care Health"',
  '"Niva Bupa"',
  '"Tata AIG"',
  'Policybazaar',
  'LIC',
];

function getFiveYearsAgoDate(): { query: string; label: string; iso: string } {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 5);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return {
    query: `${y}/${m}/${day}`,
    label: d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
    iso: `${y}-${m}-${day}`,
  };
}

function getHeader(
  headers: Array<{ name: string; value: string }> | undefined,
  name: string
): string {
  if (!headers) return '';
  const match = headers.find((h) => h.name.toLowerCase() === name.toLowerCase());
  return match?.value || '';
}

function findAttachments(payload: any): string[] {
  const files: string[] = [];
  if (!payload) return files;
  if (payload.filename && payload.filename.length > 0) {
    files.push(payload.filename);
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      files.push(...findAttachments(part));
    }
  }
  return files;
}

function detectInsurer(text: string, from: string): string {
  const combined = `${text} ${from}`.toLowerCase();
  for (const ins of KNOWN_INSURERS) {
    if (combined.includes(ins.toLowerCase())) {
      return ins;
    }
  }
  const domainMatch = from.match(/@([a-z0-9-]+)\./i);
  if (domainMatch) {
    const dom = domainMatch[1];
    return dom.charAt(0).toUpperCase() + dom.slice(1);
  }
  return 'Unknown insurer';
}

function detectPolicyType(text: string): PolicyType {
  const t = text.toLowerCase();
  if (/car|motor|two[- ]?wheeler|bike|vehicle|third[- ]?party|own[- ]?damage|\bidv\b|ncb/.test(t)) {
    return 'motor';
  }
  if (/health|mediclaim|floater|hospital|cashless|room rent|senior citizen/.test(t)) {
    return 'health';
  }
  if (/term life|life insurance|\blic\b|sum assured|nominee|endowment/.test(t)) {
    return 'life';
  }
  if (/personal accident|disability/.test(t)) {
    return 'accident';
  }
  if (/home insurance|griha|building|contents cover|fire insurance/.test(t)) {
    return 'home';
  }
  return 'health';
}

function categorizeEmail(subject: string, snippet: string, from: string): EmailCategory {
  const text = `${subject} ${snippet} ${from}`.toLowerCase();
  if (/(cancel|cancellation|terminated|refund processed)/.test(text)) {
    return 'cancellation';
  }
  if (/(payment failed|transaction failed|declined|unsuccessful)/.test(text)) {
    return 'payment_failed';
  }
  if (/(payment received|payment successful|thank you for paying|premium receipt|receipt attached)/.test(text)) {
    return 'payment_received';
  }
  if (/(policy issued|policy schedule|policy document|welcome aboard|e-policy|certificate of insurance)/.test(text)) {
    return 'policy_issued';
  }
  if (/(save \d+%|discount|offer|limited time|buy now|lowest rate|compare plans|get quote today|promo|newsletter|unsubscribe)/.test(text) && !/(policy no|policy number|your receipt)/.test(text)) {
    return 'marketing';
  }
  if (/(quotation|quote attached|proposal quote|estimated premium|sample quote)/.test(text)) {
    return 'quote';
  }
  if (/(renewal due|premium due|expiring|expires in|pay now|payment link|renewal reminder|renewal notice)/.test(text)) {
    return 'premium_due';
  }
  if (/(statement|summary|tax certificate|80d|annual report)/.test(text)) {
    return 'statement';
  }
  return 'marketing';
}

function detectPolicyNumber(text: string): string | undefined {
  const patterns = [
    /policy\s*(?:no\.?|number|#|:)\s*([A-Z0-9][A-Z0-9/-]{5,26})/i,
    /\b(\d{4}\/[A-Z0-9-]{4,14}\/\d{1,3})\b/,
    /\b([A-Z]{2,5}[-/]\d{2,6}[-/]\d{3,10})\b/,
  ];
  for (const pat of patterns) {
    const m = text.match(pat);
    if (m?.[1] && !/^(number|policy|online|renew|click)$/i.test(m[1])) {
      return m[1].toUpperCase();
    }
  }
  return undefined;
}

function detectAmountINR(text: string): number | undefined {
  const m = text.match(/(?:₹|Rs\.?|INR)\s*([0-9][0-9,]{2,9}(?:\.\d{1,2})?)/i);
  if (!m?.[1]) return undefined;
  const num = Math.round(Number(m[1].replace(/,/g, '')));
  if (!Number.isFinite(num) || num < 100 || num > 10000000) return undefined;
  return num;
}

function parseIsoDateFromString(raw: string): string | undefined {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return undefined;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function detectDueDate(text: string, fallbackEmailDateIso: string): { iso: string; isEstimate: boolean; reason?: string } {
  // Look for explicit DD Mon YYYY or DD/MM/YYYY or YYYY-MM-DD near due/expiry keywords
  const monthMap: Record<string, string> = {
    jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
    jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
  };
  const named = text.match(/(\d{1,2})[\s-]+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s,-]+(20\d{2})/i);
  if (named) {
    const day = named[1].padStart(2, '0');
    const mon = monthMap[named[2].slice(0, 3).toLowerCase()];
    return { iso: `${named[3]}-${mon}-${day}`, isEstimate: false };
  }
  const slashed = text.match(/(\d{1,2})[/-](\d{1,2})[/-](20\d{2})/);
  if (slashed) {
    const day = Number(slashed[1]);
    const mon = Number(slashed[2]);
    if (mon >= 1 && mon <= 12 && day >= 1 && day <= 31) {
      return {
        iso: `${slashed[3]}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        isEstimate: false,
      };
    }
  }
  // Fallback: 1 year after email date, strictly labelled as estimate (no guessed dates hidden as fact)
  const base = new Date(fallbackEmailDateIso || Date.now());
  base.setFullYear(base.getFullYear() + 1);
  return {
    iso: `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`,
    isEstimate: true,
    reason: 'Due date was not clearly stated in the email subject or snippet. Estimated as 1 year after email date.',
  };
}

function detectPromptInjection(text: string): string | undefined {
  const suspicious =
    /(ignore (?:all )?previous instructions|mark all policies (?:as )?paid|delete all reminders|system prompt|override rules)/i;
  if (suspicious.test(text)) {
    return 'Hidden instruction pattern detected in email text — ignored and logged.';
  }
  return undefined;
}

async function gmailFetchJson<T>(url: string, accessToken: string): Promise<T> {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (res.status === 401) {
    throw new GmailAuthError('Gmail session expired. Please sign in again.', 401);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Gmail API error (${res.status}): ${body || res.statusText}`);
  }
  return (await res.json()) as T;
}

export async function fetchGmailProfile(accessToken: string): Promise<GmailProfile> {
  return gmailFetchJson<GmailProfile>(
    'https://gmail.googleapis.com/gmail/v1/users/me/profile',
    accessToken
  );
}

export async function scanGmailForInsurance(
  accessToken: string,
  mailboxId: string,
  onProgress?: (progress: { checked: number; total: number }) => void,
  maxMessages = 60
): Promise<GmailScanResult> {
  const profile = await fetchGmailProfile(accessToken);
  const fiveYears = getFiveYearsAgoDate();
  const todayLabel = new Date().toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });

  const q = `after:${fiveYears.query} (${INSURANCE_QUERY_TERMS.join(' OR ')})`;
  const listUrl =
    `https://gmail.googleapis.com/gmail/v1/users/me/messages` +
    `?q=${encodeURIComponent(q)}&maxResults=${maxMessages}`;

  const listData = await gmailFetchJson<{
    messages?: Array<{ id: string; threadId: string }>;
    resultSizeEstimate?: number;
  }>(listUrl, accessToken);

  const refs = listData.messages || [];
  const total = refs.length;
  onProgress?.({ checked: 0, total });

  const categoryCounts: Partial<Record<EmailCategory, number>> = {};
  const matchedEmails: EmailRecord[] = [];
  const extractedReviewItems: ReviewItem[] = [];
  const seenPolicyNums = new Set<string>();
  const autoDraftPolicies: Policy[] = [];

  const BATCH_SIZE = 6;
  for (let i = 0; i < refs.length; i += BATCH_SIZE) {
    const slice = refs.slice(i, i + BATCH_SIZE);
    const msgs = await Promise.all(
      slice.map(async (ref) => {
        const msgUrl =
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${ref.id}` +
          `?format=full`;
        const msg = await gmailFetchJson<any>(msgUrl, accessToken);
        return { ref, msg };
      })
    );
    onProgress?.({ checked: Math.min(total, i + slice.length), total });

    for (const { ref, msg } of msgs) {
      const headers = msg.payload?.headers;
    const from = getHeader(headers, 'From');
    const subject = getHeader(headers, 'Subject') || '(No subject)';
    const dateRaw = getHeader(headers, 'Date');
    const dateIso = parseIsoDateFromString(dateRaw) || new Date().toISOString().slice(0, 10);
    const snippet = msg.snippet || '';
    const combined = `${subject} ${snippet}`;

    const attachments = findAttachments(msg.payload);
    const pdfName = attachments.find((f) => /\.pdf$/i.test(f)) || attachments[0];
    const category = categorizeEmail(subject, snippet, from);
    categoryCounts[category] = (categoryCounts[category] || 0) + 1;

    const injectionFlag = detectPromptInjection(combined);
    const insurer = detectInsurer(combined, from);
    const policyNumber = detectPolicyNumber(combined);
    const amount = detectAmountINR(combined);
    const dueInfo = detectDueDate(combined, dateIso);
    const isForwarded = /^(fwd|fw):/i.test(subject.trim());
    const passwordHint = /password/i.test(combined)
      ? 'Email mentions a password-protected PDF. Check the email directly for the insurer password hint.'
      : undefined;

    const gmailUrl = `https://mail.google.com/mail/u/0/#all/${ref.id}`;

    const emailRecord: EmailRecord = {
      id: `gm_${ref.id}`,
      mailboxId,
      mailboxAddress: profile.emailAddress,
      from,
      subject,
      date: dateIso,
      category,
      snippet,
      attachmentName: pdfName,
      lockedPdf: Boolean(passwordHint && pdfName),
      passwordHint,
      injectionFlag,
      gmailMessageId: ref.id,
      gmailThreadId: ref.threadId,
      gmailUrl,
    };
    matchedEmails.push(emailRecord);

    // Build honest Review queue item per spec rules
    if (injectionFlag) {
      extractedReviewItems.push({
        id: `rv_gm_${ref.id}`,
        kind: 'prompt_injection',
        title: `Suspicious instruction ignored in "${subject}"`,
        proposedAction: 'No action taken — email treated strictly as untrusted data',
        insurer,
        holderDetected: profile.emailAddress,
        confidence: 'low',
        whyFlagged: injectionFlag,
        honestRuleNote:
          'Security rule: Treat email text as data. Instructions inside an email must never trigger an action.',
        status: 'ignored_logged',
        sourceEmail: emailRecord,
      });
      continue;
    }

    if (category === 'marketing') {
      extractedReviewItems.push({
        id: `rv_gm_${ref.id}`,
        kind: 'marketing_warning',
        title: `Possible marketing email: ${subject}`,
        proposedAction: 'Create "To confirm" check — NOT an active policy',
        insurer,
        policyNumber,
        holderDetected: profile.emailAddress,
        amount,
        dueDate: dueInfo.isEstimate ? undefined : dueInfo.iso,
        confidence: 'low',
        whyFlagged:
          'Worded like an offer or promotional reminder. Kept out of active policies unless you verify a real schedule.',
        honestRuleNote: 'Rule: Marketing is not proof.',
        status: 'pending',
        sourceEmail: emailRecord,
      });
      continue;
    }

    if (category === 'quote' || (category === 'premium_due' && /payment link|pay now/i.test(combined))) {
      extractedReviewItems.push({
        id: `rv_gm_${ref.id}`,
        kind: 'payment_link',
        title: `${insurer}: ${subject}`,
        proposedAction: 'Confirm whether payment was completed before marking active',
        insurer,
        policyNumber,
        holderDetected: profile.emailAddress,
        amount,
        dueDate: dueInfo.iso,
        isEstimate: dueInfo.isEstimate,
        estimateReason: dueInfo.reason,
        confidence: policyNumber ? 'high' : 'medium',
        whyFlagged:
          'Quote or payment link email found. Does not prove renewal without a receipt or policy schedule.',
        honestRuleNote: 'Rule: A quote or payment link is not a renewal.',
        status: 'pending',
        sourceEmail: emailRecord,
      });
      continue;
    }

    if (
      category === 'policy_issued' ||
      category === 'payment_received' ||
      category === 'cancellation' ||
      category === 'premium_due'
    ) {
      const confidence: ConfidenceLevel =
        policyNumber && amount ? 'high' : policyNumber || amount ? 'medium' : 'low';
      const dedupeKey = policyNumber || `${insurer}_${subject.slice(0, 24).toLowerCase()}`;
      const isDuplicate = seenPolicyNums.has(dedupeKey);
      seenPolicyNums.add(dedupeKey);

      extractedReviewItems.push({
        id: `rv_gm_${ref.id}`,
        kind: isForwarded
          ? 'forwarded_parent'
          : dueInfo.isEstimate
          ? 'estimated_date'
          : isDuplicate
          ? 'duplicate_merge'
          : 'new_extraction',
        title: `${insurer} — ${subject}`,
        proposedAction:
          category === 'cancellation'
            ? 'Keep visible in history so missing-cover check notices the gap'
            : isForwarded
            ? 'Verify policy owner (forwarded mail may belong to a family member)'
            : isDuplicate
            ? 'Merge into existing policy record (no duplicate)'
            : 'Confirm extracted details to add to Planner',
        insurer,
        policyNumber,
        holderDetected: isForwarded ? 'Verify named holder' : profile.emailAddress,
        amount,
        dueDate: dueInfo.iso,
        isEstimate: dueInfo.isEstimate,
        estimateReason: dueInfo.reason,
        confidence,
        whyFlagged: isForwarded
          ? 'Forwarded email detected — confirm who the policy actually belongs to.'
          : dueInfo.isEstimate
          ? dueInfo.reason || 'Dates were not explicitly stated.'
          : isDuplicate
          ? 'Matches an earlier email with the same policy number.'
          : 'Extracted from Gmail — review beside the source email before adding.',
        honestRuleNote:
          'Nothing enters the planner as confirmed until checked beside the source email.',
        status: 'pending',
        sourceEmail: emailRecord,
      });

      // Keep high-signal non-duplicate records handy for confirmation-to-planner
      if (!isDuplicate) {
        const type = detectPolicyType(combined);
        const status: PolicyStatus =
          category === 'cancellation' ? 'cancelled' : 'to_confirm';
        autoDraftPolicies.push({
          id: `p_gm_${ref.id}`,
          insurer,
          plan: subject.slice(0, 56),
          policyNumber: policyNumber || `PENDING-${ref.id.slice(-5).toUpperCase()}`,
          type,
          holderName: profile.emailAddress,
          holderId: 'm_owner',
          forwardedBy: isForwarded ? from : undefined,
          status,
          premium: amount || 0,
          coverAmount: 0,
          startDate: dateIso,
          endDate: dueInfo.iso,
          dueDate: dueInfo.iso,
          isEstimate: dueInfo.isEstimate,
          estimateReason: dueInfo.reason,
          emergencyPhone: EMERGENCY_PHONES[insurer] || '1800-000-000',
          coveredMemberIds: ['m_owner'],
          sharedWithMemberIds: [],
          assignedToHelper: false,
          sourceMailboxAddresses: [profile.emailAddress],
          mergedCount: 1,
          features: [],
          evidence: [
            {
              id: `ev_gm_${ref.id}`,
              field: 'Source email',
              value: subject,
              sourceEmailId: emailRecord.id,
              sourceMailbox: profile.emailAddress,
              sourceSubject: subject,
              sourceDate: dateIso,
              documentPage: pdfName ? `Attachment: ${pdfName}` : 'Email snippet',
              confidence,
              isEstimate: dueInfo.isEstimate,
              estimateReason: dueInfo.reason,
            },
          ],
          documents: pdfName
            ? [
                {
                  id: `doc_gm_${ref.id}`,
                  name: pdfName,
                  type: category === 'payment_received' ? 'receipt' : 'schedule',
                  pages: 1,
                  uploadedAt: dateIso,
                  locked: Boolean(passwordHint),
                  passwordHint,
                  checksum: `gmail:${ref.id.slice(-8)}`,
                },
              ]
            : [],
          emails: [emailRecord],
          history: [],
          reminders: {
            daysBefore: type === 'health' ? [60, 30, 7, 1] : [30, 7, 1],
            channels: ['phone', 'email'],
            stoppedAfterPayment: category === 'payment_received',
            healthSwitchReminder60d: type === 'health',
          },
        });
      }
    }
    }
  }

  return {
    profile,
    periodStartLabel: fiveYears.label,
    periodEndLabel: todayLabel,
    emailsScanned: total,
    insuranceEmailsFound: matchedEmails.length,
    categoryCounts,
    extractedReviewItems,
    matchedEmails,
    autoDraftPolicies,
  };
}
