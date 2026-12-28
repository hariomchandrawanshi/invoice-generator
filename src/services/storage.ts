import type {
  AppSettings,
  ClientDetails,
  CurrencyCode,
  Invoice,
  PaymentTermId,
  PersistedWorkspace,
  StoredInvoiceStatus,
} from '../types/invoice';
import { CURRENCIES } from '../utils/money';

const STORAGE_KEY = 'invoice-generator.workspace.v1';
export const CURRENT_SCHEMA_VERSION = 1;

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
      name: typeof biz.name === 'string' ? biz.name : defaults.business.name,
      logoDataUrl: typeof biz.logoDataUrl === 'string' ? biz.logoDataUrl : null,
      email: typeof biz.email === 'string' ? biz.email : '',
      phone: typeof biz.phone === 'string' ? biz.phone : '',
      website: typeof biz.website === 'string' ? biz.website : '',
      address: typeof biz.address === 'string' ? biz.address : '',
      taxId: typeof biz.taxId === 'string' ? biz.taxId : '',
    },
    defaultCurrency: isValidCurrency(obj.defaultCurrency) ? obj.defaultCurrency : defaults.defaultCurrency,
    numbering: {
      prefix: typeof num.prefix === 'string' ? num.prefix : defaults.numbering.prefix,
      nextNumber:
        typeof num.nextNumber === 'number' && Number.isFinite(num.nextNumber) && num.nextNumber >= 1
          ? Math.floor(num.nextNumber)
          : defaults.numbering.nextNumber,
      padding:
        typeof num.padding === 'number' && Number.isFinite(num.padding) && num.padding >= 1 && num.padding <= 8
          ? Math.floor(num.padding)
          : defaults.numbering.padding,
    },
    defaultPaymentTerms: isValidPaymentTerm(obj.defaultPaymentTerms)
      ? obj.defaultPaymentTerms
      : defaults.defaultPaymentTerms,
    defaultTaxLabel: typeof obj.defaultTaxLabel === 'string' ? obj.defaultTaxLabel : defaults.defaultTaxLabel,
    defaultTaxRate:
      typeof obj.defaultTaxRate === 'number' && Number.isFinite(obj.defaultTaxRate) && obj.defaultTaxRate >= 0
        ? Math.min(obj.defaultTaxRate, 100)
        : defaults.defaultTaxRate,
    defaultPaymentInfo: typeof obj.defaultPaymentInfo === 'string' ? obj.defaultPaymentInfo : '',
    defaultNotes: typeof obj.defaultNotes === 'string' ? obj.defaultNotes : defaults.defaultNotes,
    locale: typeof obj.locale === 'string' ? obj.locale : defaults.locale,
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
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry) => ({
      id: typeof entry.id === 'string' && entry.id ? entry.id : generateId(),
      description: typeof entry.description === 'string' ? entry.description : '',
      quantity: typeof entry.quantity === 'number' && Number.isFinite(entry.quantity) ? entry.quantity : 0,
      unitPrice: typeof entry.unitPrice === 'number' && Number.isFinite(entry.unitPrice) ? entry.unitPrice : 0,
    }));

  const nowIso = new Date().toISOString();

  return {
    id: obj.id,
    invoiceNumber: obj.invoiceNumber,
    issueDate: typeof obj.issueDate === 'string' ? obj.issueDate : '',
    dueDate: typeof obj.dueDate === 'string' ? obj.dueDate : '',
    currency: isValidCurrency(obj.currency) ? obj.currency : 'USD',
    paymentTerms: isValidPaymentTerm(obj.paymentTerms) ? obj.paymentTerms : 'net_30',
    status: isValidStoredStatus(obj.status) ? obj.status : 'draft',
    paidAt: typeof obj.paidAt === 'string' ? obj.paidAt : null,
    business: {
      name: typeof biz.name === 'string' ? biz.name : '',
      logoDataUrl: typeof biz.logoDataUrl === 'string' ? biz.logoDataUrl : null,
      email: typeof biz.email === 'string' ? biz.email : '',
      phone: typeof biz.phone === 'string' ? biz.phone : '',
      website: typeof biz.website === 'string' ? biz.website : '',
      address: typeof biz.address === 'string' ? biz.address : '',
      taxId: typeof biz.taxId === 'string' ? biz.taxId : '',
    },
    client: {
      name: typeof cli.name === 'string' ? cli.name : '',
      company: typeof cli.company === 'string' ? cli.company : '',
      email: typeof cli.email === 'string' ? cli.email : '',
      phone: typeof cli.phone === 'string' ? cli.phone : '',
      address: typeof cli.address === 'string' ? cli.address : '',
    },
    items,
    discountType: obj.discountType === 'fixed' ? 'fixed' : 'percentage',
    discountValue:
      typeof obj.discountValue === 'number' && Number.isFinite(obj.discountValue) && obj.discountValue >= 0
        ? obj.discountValue
        : 0,
    taxLabel: typeof obj.taxLabel === 'string' ? obj.taxLabel : 'Tax',
    taxRate:
      typeof obj.taxRate === 'number' && Number.isFinite(obj.taxRate) && obj.taxRate >= 0
        ? Math.min(obj.taxRate, 100)
        : 0,
    paymentInfo: typeof obj.paymentInfo === 'string' ? obj.paymentInfo : '',
    notes: typeof obj.notes === 'string' ? obj.notes : '',
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : nowIso,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : nowIso,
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
  const invoices = obj.invoices.map(sanitizeInvoice).filter((inv): inv is Invoice => inv !== null);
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
