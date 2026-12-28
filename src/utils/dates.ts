import type { EffectiveInvoiceStatus, Invoice, PaymentTermId } from '../types/invoice';

export interface PaymentTermOption {
  id: PaymentTermId;
  label: string;
  days: number | null;
}

export const PAYMENT_TERMS: PaymentTermOption[] = [
  { id: 'due_on_receipt', label: 'Due on Receipt', days: 0 },
  { id: 'net_7', label: 'Net 7', days: 7 },
  { id: 'net_15', label: 'Net 15', days: 15 },
  { id: 'net_30', label: 'Net 30', days: 30 },
  { id: 'net_45', label: 'Net 45', days: 45 },
  { id: 'net_60', label: 'Net 60', days: 60 },
  { id: 'custom', label: 'Custom Date', days: null },
];

export function getPaymentTermLabel(term: PaymentTermId): string {
  return PAYMENT_TERMS.find((t) => t.id === term)?.label ?? 'Custom Date';
}

/** Return today's local date in YYYY-MM-DD format. */
export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Parse a YYYY-MM-DD string as a local calendar date (no UTC off-by-one shift). */
export function parseLocalIsoDate(isoDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

/** Add days to a YYYY-MM-DD date string and return YYYY-MM-DD. */
export function addDaysToIsoDate(isoDate: string, days: number): string {
  const parsed = parseLocalIsoDate(isoDate) ?? new Date();
  parsed.setDate(parsed.getDate() + days);
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Compute due date automatically from issue date and payment term. */
export function calculateDueDate(issueDate: string, term: PaymentTermId): string | null {
  const option = PAYMENT_TERMS.find((t) => t.id === term);
  if (!option || option.days === null) return null;
  return addDaysToIsoDate(issueDate, option.days);
}

/** Format YYYY-MM-DD as a clean readable date (e.g., Dec 27, 2026). */
export function formatDisplayDate(isoDate: string): string {
  const parsed = parseLocalIsoDate(isoDate);
  if (!parsed) return isoDate || '—';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(parsed);
}

/** Compute whole calendar days overdue relative to today (0 if not overdue). */
export function getDaysOverdue(invoice: Pick<Invoice, 'status' | 'dueDate'>, todayIso = getTodayIsoDate()): number {
  if (invoice.status !== 'pending') return 0;
  const due = parseLocalIsoDate(invoice.dueDate);
  const today = parseLocalIsoDate(todayIso);
  if (!due || !today) return 0;
  const diffMs = today.getTime() - due.getTime();
  if (diffMs <= 0) return 0;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

/** Determine effective invoice status (auto-classifying past-due pending invoices as overdue). */
export function getEffectiveStatus(
  invoice: Pick<Invoice, 'status' | 'dueDate'>,
  todayIso = getTodayIsoDate(),
): EffectiveInvoiceStatus {
  if (invoice.status === 'paid') return 'paid';
  if (invoice.status === 'draft') return 'draft';
  return getDaysOverdue(invoice, todayIso) > 0 ? 'overdue' : 'pending';
}

/** Format an invoice sequence number with prefix and zero-padding (e.g., INV-0001). */
export function formatInvoiceNumber(prefix: string, number: number, padding: number): string {
  const safeNum = Math.max(1, Math.floor(Number.isFinite(number) ? number : 1));
  const safePad = Math.max(1, Math.min(8, Math.floor(Number.isFinite(padding) ? padding : 4)));
  return `${prefix}${String(safeNum).padStart(safePad, '0')}`;
}
