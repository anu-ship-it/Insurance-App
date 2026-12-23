import { Policy } from '../types';
import { maskPolicyNumber, parseIsoDate } from '../utils/format';

export class CalendarAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'CalendarAuthError';
    this.status = status;
  }
}

export interface CalendarSyncResult {
  policyId: string;
  eventId: string;
  htmlLink: string;
  action: 'created' | 'updated';
}

const CALENDAR_BASE = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

function nextDayIso(isoDate: string): string {
  const d = parseIsoDate(isoDate);
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildCalendarEventBody(policy: Policy, lockScreenPrivacy: boolean) {
  const summary = lockScreenPrivacy
    ? `Insurance renewal due: ${policy.insurer}`
    : `Insurance renewal: ${policy.insurer} — ${policy.plan}`;

  const descLines = [
    `Holder: ${policy.holderName}`,
    `Policy number: ${maskPolicyNumber(policy.policyNumber, lockScreenPrivacy)}`,
    policy.type === 'health'
      ? 'Note: Health porting/switch requests are typically due 45 days before renewal.'
      : null,
    policy.isEstimate
      ? `Estimate note: ${policy.estimateReason || 'Due date is estimated — verify on policy PDF.'}`
      : null,
    'Renew directly on your insurer’s website, then confirm the payment receipt in PolicyDesk.',
  ].filter(Boolean);

  // Google Calendar accepts up to 5 reminder overrides; max 40320 min (28 days) for popup, or 4 weeks
  // Note: Google Calendar API limits override minutes to 0..40320 (28 days)
  const overrides = (policy.reminders.daysBefore.length > 0 ? policy.reminders.daysBefore : [30, 7, 1])
    .map((days) => Math.min(40320, Math.max(0, days * 1440)))
    .filter((v, idx, arr) => arr.indexOf(v) === idx)
    .slice(0, 5)
    .flatMap((minutes) => {
      const items: Array<{ method: 'popup' | 'email'; minutes: number }> = [];
      if (policy.reminders.channels.includes('popup' as any) || policy.reminders.channels.includes('phone')) {
        items.push({ method: 'popup', minutes });
      }
      if (policy.reminders.channels.includes('email')) {
        items.push({ method: 'email', minutes });
      }
      return items.length > 0 ? items : [{ method: 'popup' as const, minutes }];
    })
    .slice(0, 5);

  return {
    summary,
    description: descLines.join('\n'),
    start: { date: policy.dueDate },
    end: { date: nextDayIso(policy.dueDate) },
    reminders: {
      useDefault: false,
      overrides,
    },
    extendedProperties: {
      private: {
        policydeskPolicyId: policy.id,
        policydeskSource: 'PolicyDesk',
      },
    },
  };
}

async function calendarFetchJson<T>(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  if (res.status === 401) {
    throw new CalendarAuthError('Google session expired. Please sign in again.', 401);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    if (res.status === 403 && /insufficient/i.test(body)) {
      throw new CalendarAuthError(
        'Google Calendar permission is missing on your current sign-in. Please sign out and sign in again to approve Calendar access.',
        403
      );
    }
    throw new Error(`Google Calendar error (${res.status}): ${body || res.statusText}`);
  }
  if (res.status === 204) {
    return {} as T;
  }
  return (await res.json()) as T;
}

async function findExistingEventId(
  accessToken: string,
  policy: Policy
): Promise<string | null> {
  if (policy.calendarEventId) {
    return policy.calendarEventId;
  }
  const prop = encodeURIComponent(`policydeskPolicyId=${policy.id}`);
  const data = await calendarFetchJson<{ items?: Array<{ id: string }> }>(
    `${CALENDAR_BASE}?privateExtendedProperty=${prop}&maxResults=1`,
    accessToken
  );
  return data.items?.[0]?.id || null;
}

export async function syncPolicyToCalendar(
  accessToken: string,
  policy: Policy,
  lockScreenPrivacy: boolean
): Promise<CalendarSyncResult> {
  const body = buildCalendarEventBody(policy, lockScreenPrivacy);
  const existingId = await findExistingEventId(accessToken, policy);

  if (existingId) {
    const updated = await calendarFetchJson<{ id: string; htmlLink: string }>(
      `${CALENDAR_BASE}/${encodeURIComponent(existingId)}`,
      accessToken,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      }
    );
    return {
      policyId: policy.id,
      eventId: updated.id,
      htmlLink: updated.htmlLink,
      action: 'updated',
    };
  }

  const created = await calendarFetchJson<{ id: string; htmlLink: string }>(
    CALENDAR_BASE,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  );
  return {
    policyId: policy.id,
    eventId: created.id,
    htmlLink: created.htmlLink,
    action: 'created',
  };
}

export async function deletePolicyCalendarEvent(
  accessToken: string,
  eventId: string
): Promise<void> {
  await calendarFetchJson<void>(
    `${CALENDAR_BASE}/${encodeURIComponent(eventId)}`,
    accessToken,
    { method: 'DELETE' }
  );
}

export async function listPolicyDeskCalendarEvents(
  accessToken: string
): Promise<Array<{ id: string; policyId?: string; htmlLink: string; summary: string; date?: string }>> {
  const prop = encodeURIComponent('policydeskSource=PolicyDesk');
  const data = await calendarFetchJson<{
    items?: Array<{
      id: string;
      htmlLink: string;
      summary: string;
      start?: { date?: string; dateTime?: string };
      extendedProperties?: { private?: { policydeskPolicyId?: string } };
    }>;
  }>(`${CALENDAR_BASE}?privateExtendedProperty=${prop}&maxResults=100`, accessToken);

  return (data.items || []).map((item) => ({
    id: item.id,
    policyId: item.extendedProperties?.private?.policydeskPolicyId,
    htmlLink: item.htmlLink,
    summary: item.summary,
    date: item.start?.date || item.start?.dateTime?.slice(0, 10),
  }));
}
