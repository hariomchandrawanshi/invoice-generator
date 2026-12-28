export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD';

export type PaymentTermId =
  | 'due_on_receipt'
  | 'net_7'
  | 'net_15'
  | 'net_30'
  | 'net_45'
  | 'net_60'
  | 'custom';

/** Stored status values controlled by the user. Overdue is derived dynamically from dueDate. */
export type StoredInvoiceStatus = 'draft' | 'pending' | 'paid';

/** Effective status used for UI display, statistics, and filtering. */
export type EffectiveInvoiceStatus = 'draft' | 'pending' | 'paid' | 'overdue';

export type DiscountType = 'percentage' | 'fixed';

export interface BusinessDetails {
  name: string;
  logoDataUrl: string | null;
  email: string;
  phone: string;
  website: string;
  address: string;
  taxId: string;
}

export interface ClientDetails {
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
}

export interface LineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  currency: CurrencyCode;
  paymentTerms: PaymentTermId;
  status: StoredInvoiceStatus;
  paidAt: string | null; // ISO timestamp
  business: BusinessDetails;
  client: ClientDetails;
  items: LineItem[];
  discountType: DiscountType;
  discountValue: number; // % (0-100) or fixed currency amount
  taxLabel: string; // e.g. GST, VAT, Sales Tax
  taxRate: number; // % (0-100)
  paymentInfo: string; // bank / UPI / wire instructions
  notes: string;
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
}

export interface InvoiceNumberingPreferences {
  prefix: string;
  nextNumber: number;
  padding: number;
}

export interface AppSettings {
  business: BusinessDetails;
  defaultCurrency: CurrencyCode;
  numbering: InvoiceNumberingPreferences;
  defaultPaymentTerms: PaymentTermId;
  defaultTaxLabel: string;
  defaultTaxRate: number;
  defaultPaymentInfo: string;
  defaultNotes: string;
  locale: string;
}

export interface InvoiceTotals {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  grandTotal: number;
}

export interface PersistedWorkspace {
  schemaVersion: number;
  invoices: Invoice[];
  settings: AppSettings;
}

export type AppView =
  | { name: 'dashboard' }
  | { name: 'invoices' }
  | { name: 'create' }
  | { name: 'edit'; invoiceId: string }
  | { name: 'view'; invoiceId: string }
  | { name: 'settings' };

export type StatusFilter = 'all' | EffectiveInvoiceStatus;
export type SortOption = 'updated_desc' | 'issue_desc' | 'due_asc' | 'amount_desc' | 'number_desc';
