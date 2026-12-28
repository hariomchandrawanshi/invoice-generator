import type {
  AppSettings,
  ClientDetails,
  CurrencyCode,
  Invoice,
  PaymentTermId,
  PersistedWorkspace,
  StoredInvoiceStatus,
} from '../types/invoice';
import { parseLocalIsoDate } from '../utils/dates';
import { isSafeLogoDataUrl } from '../utils/logo';
import { CURRENCIES } from '../utils/money';
import { isValidUrl, MAX_NUMERIC_VALUE } from '../utils/validation';

const STORAGE_KEY = 'invoice-generator.workspace.v1';
const MAX_BACKUP_BYTES = 10 * 1024 * 1024; // 10 MB safety limit
const MAX_INVOICES = 5000;
const MAX_ITEMS_PER_INVOICE = 500;
const MAX_SHORT_TEXT = 256;
const MAX_LONG_TEXT = 10_000;
export const CURRENT_SCHEMA_VERSION = 1;

function cleanText(value: unknown, maxLength = MAX_SHORT_TEXT, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.length > maxLength ? value.slice(0, maxLength) : value;
}

function cleanWebsite(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim().slice(0, 2048);
  return isValidUrl(trimmed) ? trimmed : '';
}

function cleanDate(value: unknown): string {
  if (typeof value !== 'string') return '';
  return parseLocalIsoDate(value) ? value : '';
}

function cleanNonNegative(value: unknown, max = MAX_NUMERIC_VALUE): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 0;
  return Math.min(value, max);
}

export function createDefaultSettings(): AppSettings {
  return {
    business: {
      name: '',
      logoDataUrl: null,
      email: '',
      phone: '',
      website: '',
      address: '',
      taxId: '',
    },
    defaultCurrency: 'USD',
    numbering: {
      prefix: 'INV-',
      nextNumber: 1,
      padding: 4,
    },
    defaultPaymentTerms: 'net_30',
    defaultTaxLabel: 'Tax',
    defaultTaxRate: 0,
    defaultPaymentInfo: '',
    defaultNotes: 'Thank you for your business. Please include the invoice number with your payment.',
    locale: 'en',
  };
}

export function createDefaultWorkspace(): PersistedWorkspace {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    invoices: [],
    settings: createDefaultSettings(),
  };
}

function isValidCurrency(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && value in CURRENCIES;
}

function isValidPaymentTerm(value: unknown): value is PaymentTermId {
  return (
    value === 'due_on_receipt' ||
    value === 'net_7' ||
    value === 'net_15' ||
    value === 'net_30' ||
    value === 'net_45' ||
    value === 'net_60' ||
    value === 'custom'
  );
}

function isValidStoredStatus(value: unknown): value is StoredInvoiceStatus {
  return value === 'draft' || value === 'pending' || value === 'paid';
}

function sanitizeSettings(raw: unknown): AppSettings {
  const defaults = createDefaultSettings();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;
  const biz = (obj.business && typeof obj.business === 'object' ? obj.business : {}) as Record<string, unknown>;
  const num = (obj.numbering && typeof obj.numbering === 'object' ? obj.numbering : {}) as Record<string, unknown>;

  return {
    business: {
      name: cleanText(biz.name, MAX_SHORT_TEXT, defaults.business.name),
      logoDataUrl: isSafeLogoDataUrl(biz.logoDataUrl) ? biz.logoDataUrl : null,
      email: cleanText(biz.email, 254),
      phone: cleanText(biz.phone, 64),
      website: cleanWebsite(biz.website),
      address: cleanText(biz.address, MAX_LONG_TEXT),
      taxId: cleanText(biz.taxId, 128),
    },
    defaultCurrency: isValidCurrency(obj.defaultCurrency) ? obj.defaultCurrency : defaults.defaultCurrency,
    numbering: {
      prefix: cleanText(num.prefix, 32, defaults.numbering.prefix),
      nextNumber:
        typeof num.nextNumber === 'number' && Number.isFinite(num.nextNumber) && num.nextNumber >= 1
          ? Math.min(Math.floor(num.nextNumber), 999_999_999)
          : defaults.numbering.nextNumber,
      padding:
        typeof num.padding === 'number' && Number.isFinite(num.padding) && num.padding >= 1 && num.padding <= 8
          ? Math.floor(num.padding)
          : defaults.numbering.padding,
    },
    defaultPaymentTerms: isValidPaymentTerm(obj.defaultPaymentTerms)
      ? obj.defaultPaymentTerms
      : defaults.defaultPaymentTerms,
    defaultTaxLabel: cleanText(obj.defaultTaxLabel, 64, defaults.defaultTaxLabel),
    defaultTaxRate: cleanNonNegative(obj.defaultTaxRate, 100),
    defaultPaymentInfo: cleanText(obj.defaultPaymentInfo, MAX_LONG_TEXT),
    defaultNotes: cleanText(obj.defaultNotes, MAX_LONG_TEXT, defaults.defaultNotes),
    locale: cleanText(obj.locale, 16, defaults.locale),
  };
}

function sanitizeInvoice(raw: unknown): Invoice | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || !obj.id) return null;
  if (typeof obj.invoiceNumber !== 'string') return null;

  const biz = (obj.business && typeof obj.business === 'object' ? obj.business : {}) as Record<string, unknown>;
  const cli = (obj.client && typeof obj.client === 'object' ? obj.client : {}) as Record<string, unknown>;
  const rawItems = Array.isArray(obj.items) ? obj.items : [];

  const items = rawItems
    .slice(0, MAX_ITEMS_PER_INVOICE)
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry) => ({
      id: typeof entry.id === 'string' && entry.id.trim() ? entry.id.slice(0, 128) : generateId(),
      description: cleanText(entry.description, 1000),
      quantity: cleanNonNegative(entry.quantity),
      unitPrice: cleanNonNegative(entry.unitPrice),
    }));

  const nowIso = new Date().toISOString();

  return {
    id: obj.id.slice(0, 128),
    invoiceNumber: cleanText(obj.invoiceNumber, 64),
    issueDate: cleanDate(obj.issueDate),
    dueDate: cleanDate(obj.dueDate),
    currency: isValidCurrency(obj.currency) ? obj.currency : 'USD',
    paymentTerms: isValidPaymentTerm(obj.paymentTerms) ? obj.paymentTerms : 'net_30',
    status: isValidStoredStatus(obj.status) ? obj.status : 'draft',
    paidAt: typeof obj.paidAt === 'string' ? obj.paidAt.slice(0, 64) : null,
    business: {
      name: cleanText(biz.name, MAX_SHORT_TEXT),
      logoDataUrl: isSafeLogoDataUrl(biz.logoDataUrl) ? biz.logoDataUrl : null,
      email: cleanText(biz.email, 254),
      phone: cleanText(biz.phone, 64),
      website: cleanWebsite(biz.website),
      address: cleanText(biz.address, MAX_LONG_TEXT),
      taxId: cleanText(biz.taxId, 128),
    },
    client: {
      name: cleanText(cli.name, MAX_SHORT_TEXT),
      company: cleanText(cli.company, MAX_SHORT_TEXT),
      email: cleanText(cli.email, 254),
      phone: cleanText(cli.phone, 64),
      address: cleanText(cli.address, MAX_LONG_TEXT),
    },
    items,
    discountType: obj.discountType === 'fixed' ? 'fixed' : 'percentage',
    discountValue:
      obj.discountType === 'fixed'
        ? cleanNonNegative(obj.discountValue)
        : cleanNonNegative(obj.discountValue, 100),
    taxLabel: cleanText(obj.taxLabel, 64, 'Tax'),
    taxRate: cleanNonNegative(obj.taxRate, 100),
    paymentInfo: cleanText(obj.paymentInfo, MAX_LONG_TEXT),
    notes: cleanText(obj.notes, MAX_LONG_TEXT),
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt.slice(0, 64) : nowIso,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt.slice(0, 64) : nowIso,
  };
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Load persisted workspace from localStorage with safe schema sanitization. */
export function loadWorkspace(): { workspace: PersistedWorkspace; error: string | null } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { workspace: createDefaultWorkspace(), error: null };
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const invoices = Array.isArray(parsed.invoices)
      ? parsed.invoices.map(sanitizeInvoice).filter((inv): inv is Invoice => inv !== null)
      : [];
    const settings = sanitizeSettings(parsed.settings);
    return {
      workspace: {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        invoices,
        settings,
      },
      error: null,
    };
  } catch {
    return {
      workspace: createDefaultWorkspace(),
      error: 'Saved browser data could not be read. Starting with a clean workspace.',
    };
  }
}

/** Save workspace to localStorage and report quota or storage errors cleanly. */
export function saveWorkspace(workspace: PersistedWorkspace): { ok: boolean; error: string | null } {
  try {
    const serialized = JSON.stringify({
      ...workspace,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    });
    window.localStorage.setItem(STORAGE_KEY, serialized);
    return { ok: true, error: null };
  } catch (err) {
    const message =
      err instanceof DOMException && (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED')
        ? 'Browser storage is full. Try removing large logos or exporting a backup and clearing older invoices.'
        : 'Unable to save changes to browser storage.';
    return { ok: false, error: message };
  }
}

/** Clear all local workspace data. */
export function clearWorkspace(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted environments
  }
}

/** Parse and validate an imported JSON backup file. */
export function parseBackupJson(jsonText: string): PersistedWorkspace {
  if (jsonText.length > MAX_BACKUP_BYTES) {
    throw new Error('Backup file is too large (maximum 10 MB).');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup structure.');
  }
  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.invoices)) {
    throw new Error('Backup file is missing the invoices list.');
  }

  const seenIds = new Set<string>();
  const invoices = obj.invoices
    .slice(0, MAX_INVOICES)
    .map(sanitizeInvoice)
    .filter((inv): inv is Invoice => inv !== null)
    .map((inv) => {
      if (seenIds.has(inv.id)) {
        const nextId = generateId();
        seenIds.add(nextId);
        return { ...inv, id: nextId };
      }
      seenIds.add(inv.id);
      return inv;
    });

  const settings = sanitizeSettings(obj.settings);
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    invoices,
    settings,
  };
}

/** Trigger a client-side download of the full workspace as a JSON backup file. */
export function downloadWorkspaceBackup(workspace: PersistedWorkspace): void {
  const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  anchor.href = url;
  anchor.download = `invoice-generator-backup-${stamp}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/** Derive unique previous clients strictly from user-saved invoices for quick-fill autocomplete. */
export function extractSavedClients(invoices: Invoice[]): ClientDetails[] {
  const seen = new Map<string, ClientDetails>();
  for (const inv of invoices) {
    const key = `${inv.client.name.trim().toLowerCase()}|${inv.client.company.trim().toLowerCase()}`;
    if (!key || key === '|') continue;
    if (!seen.has(key)) {
      seen.set(key, { ...inv.client });
    }
  }
  return Array.from(seen.values());
}
