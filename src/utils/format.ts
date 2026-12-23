import { Policy, Role } from '../types';
import { TODAY_ISO } from '../data/demoData';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function daysUntil(isoDate: string, fromIso: string = TODAY_ISO): number {
  const target = parseIsoDate(isoDate);
  const origin = parseIsoDate(fromIso);
  return Math.round((target.getTime() - origin.getTime()) / MS_PER_DAY);
}

export function formatDateShort(isoDate: string): string {
  if (!isoDate) return '—';
  const d = parseIsoDate(isoDate);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMonthYear(isoDate: string): string {
  const d = parseIsoDate(isoDate);
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export function formatINR(amount: number, mask?: boolean): string {
  if (mask) return '₹•••••';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatINRCompact(amount: number): string {
  if (amount >= 10000000) {
    const cr = amount / 10000000;
    return `₹${Number.isInteger(cr) ? cr : cr.toFixed(2).replace(/\.?0+$/, '')} Cr`;
  }
  if (amount >= 100000) {
    const lk = amount / 100000;
    return `₹${Number.isInteger(lk) ? lk : lk.toFixed(1).replace(/\.?0+$/, '')} L`;
  }
  return formatINR(amount);
}

export function maskPolicyNumber(num: string, mask: boolean): string {
  if (!mask) return num;
  if (num.length <= 4) return '••••';
  return `••••-${num.slice(-4)}`;
}

export function addOneYearIso(isoDate: string): string {
  const d = parseIsoDate(isoDate);
  d.setFullYear(d.getFullYear() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function nowTimestampIST(): string {
  return new Date().toLocaleString('en-IN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).replace(',', '') + ' IST';
}

export function filterPoliciesByRole(policies: Policy[], role: Role): Policy[] {
  if (role === 'owner') return policies;
  if (role === 'family') {
    return policies.filter(
      (p) => p.sharedWithMemberIds.length > 0
    );
  }
  // Helper (accounts staff) ONLY sees assigned company vehicle policies — NO health/life documents
  return policies.filter(
    (p) => p.assignedToHelper && p.type === 'motor'
  );
}

export function exportPlannerCsv(policies: Policy[]): void {
  const headers = [
    'Insurer',
    'Plan',
    'Policy Number',
    'Type',
    'Holder',
    'Status',
    'Due Date',
    'Days Left',
    'Premium (INR)',
    'Cover Amount (INR)',
    'Estimated Date',
    'Source Mailboxes',
  ];
  const rows = policies.map((p) => [
    p.insurer,
    p.plan,
    p.policyNumber,
    p.type,
    p.holderName,
    p.status,
    p.dueDate,
    String(daysUntil(p.dueDate)),
    String(p.premium),
    String(p.coverAmount),
    p.isEstimate ? 'Yes' : 'No',
    p.sourceMailboxAddresses.join('; '),
  ]);
  const escape = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(escape).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `PolicyDesk_Renewal_Planner_${TODAY_ISO}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportPlannerIcs(policies: Policy[]): void {
  const activePolicies = policies.filter(
    (p) => p.status !== 'cancelled' && p.status !== 'no_renewal_needed'
  );
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PolicyDesk//Renewal Planner Demo//EN',
    'CALSCALE:GREGORIAN',
  ];

  for (const p of activePolicies) {
    const dt = p.dueDate.replace(/-/g, '');
    const nextDayDate = parseIsoDate(p.dueDate);
    nextDayDate.setDate(nextDayDate.getDate() + 1);
    const dtEnd = `${nextDayDate.getFullYear()}${String(nextDayDate.getMonth() + 1).padStart(2, '0')}${String(nextDayDate.getDate()).padStart(2, '0')}`;
    const summary = `Insurance renewal: ${p.insurer} ${p.plan}`;
    // Keep lock-screen safe summary minimal
    const description = `Holder: ${p.holderName}\\nDue: ${p.dueDate}\\nNote: Renew on insurer's own website. Confirm payment receipt afterwards.`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${p.id}@policydesk.demo`,
      `DTSTART;VALUE=DATE:${dt}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${description}`,
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `PolicyDesk_Renewals_${TODAY_ISO}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportJsonBackup(data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `PolicyDesk_Data_Export_${TODAY_ISO}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
