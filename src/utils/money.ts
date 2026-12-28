import type { CurrencyCode, DiscountType, Invoice, InvoiceTotals, LineItem } from '../types/invoice';

export interface CurrencyConfig {
  code: CurrencyCode;
  name: string;
  symbol: string;
  pdfPrefix: string; // Safe ASCII/WinAnsi prefix for standard PDF fonts (no missing glyphs like ₹)
  locale: string;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  USD: { code: 'USD', name: 'US Dollar', symbol: '$', pdfPrefix: '$', locale: 'en-US' },
  INR: { code: 'INR', name: 'Indian Rupee', symbol: '₹', pdfPrefix: 'INR ', locale: 'en-IN' },
  EUR: { code: 'EUR', name: 'Euro', symbol: '€', pdfPrefix: 'EUR ', locale: 'en-IE' },
  GBP: { code: 'GBP', name: 'British Pound', symbol: '£', pdfPrefix: '£', locale: 'en-GB' },
  CAD: { code: 'CAD', name: 'Canadian Dollar', symbol: 'CA$', pdfPrefix: 'CA$', locale: 'en-CA' },
  AUD: { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', pdfPrefix: 'A$', locale: 'en-AU' },
};

export const CURRENCY_LIST: CurrencyConfig[] = Object.values(CURRENCIES);

/** Round a finite number to 2 decimal places safely, avoiding binary floating-point drift. */
export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  return (sign * Math.round((Math.abs(value) + Number.EPSILON) * 100)) / 100;
}

/** Calculate exact line total for a single line item using scaled rounding. */
export function calculateLineTotal(item: Pick<LineItem, 'quantity' | 'unitPrice'>): number {
  const qty = Number.isFinite(item.quantity) && item.quantity >= 0 ? item.quantity : 0;
  const price = Number.isFinite(item.unitPrice) && item.unitPrice >= 0 ? item.unitPrice : 0;
  // Convert unitPrice to integer cents when possible to avoid drift like 19.99 * 3 = 59.970000000000006
  const priceScaled = Math.round((price + Number.EPSILON) * 10000);
  const qtyScaled = Math.round((qty + Number.EPSILON) * 10000);
  return roundCurrency((priceScaled * qtyScaled) / 100000000);
}

/** Calculate subtotal, discount, taxable base, tax, and grand total for an invoice. */
export function calculateInvoiceTotals(
  items: LineItem[],
  discountType: DiscountType,
  discountValue: number,
  taxRate: number,
): InvoiceTotals {
  // Accumulate subtotal in integer cents
  const subtotalCents = items.reduce((sum, item) => {
    return sum + Math.round(calculateLineTotal(item) * 100);
  }, 0);
  const subtotal = subtotalCents / 100;

  const safeDiscountVal = Number.isFinite(discountValue) && discountValue > 0 ? discountValue : 0;
  let discountCents = 0;

  if (discountType === 'percentage') {
    const pct = Math.min(safeDiscountVal, 100);
    discountCents = Math.round((subtotalCents * pct) / 100);
  } else {
    discountCents = Math.round(safeDiscountVal * 100);
  }

  // Discount cannot exceed subtotal
  discountCents = Math.min(Math.max(discountCents, 0), subtotalCents);
  const discountAmount = discountCents / 100;

  const taxableCents = subtotalCents - discountCents;
  const taxableAmount = taxableCents / 100;

  const safeTaxRate = Number.isFinite(taxRate) && taxRate > 0 ? Math.min(taxRate, 100) : 0;
  const taxCents = Math.round((taxableCents * safeTaxRate) / 100);
  const taxAmount = taxCents / 100;

  const grandTotal = (taxableCents + taxCents) / 100;

  return {
    subtotal,
    discountAmount,
    taxableAmount,
    taxAmount,
    grandTotal,
  };
}

export function getInvoiceTotal(invoice: Invoice): InvoiceTotals {
  return calculateInvoiceTotals(
    invoice.items,
    invoice.discountType,
    invoice.discountValue,
    invoice.taxRate,
  );
}

/** Format a numeric amount using locale-aware currency formatting for browser UI and A4 print. */
export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const cfg = CURRENCIES[currency] ?? CURRENCIES.USD;
  const safe = roundCurrency(amount);
  try {
    return new Intl.NumberFormat(cfg.locale, {
      style: 'currency',
      currency: cfg.code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safe);
  } catch {
    return `${cfg.symbol}${safe.toFixed(2)}`;
  }
}

/**
 * Format a numeric amount for jsPDF standard Helvetica output.
 * Avoids missing Unicode glyphs (like ₹ or € in some viewers) by using crisp ISO prefixes.
 */
export function formatCurrencyForPdf(amount: number, currency: CurrencyCode): string {
  const cfg = CURRENCIES[currency] ?? CURRENCIES.USD;
  const safe = roundCurrency(amount);
  const formattedNumber = new Intl.NumberFormat(cfg.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(safe));
  const sign = safe < 0 ? '-' : '';
  return `${sign}${cfg.pdfPrefix}${formattedNumber}`;
}

/** Group invoice grand totals by currency code so different currencies are never summed together. */
export function groupTotalsByCurrency(
  invoices: Invoice[],
): Array<{ currency: CurrencyCode; amount: number; count: number }> {
  const map = new Map<CurrencyCode, { cents: number; count: number }>();
  for (const inv of invoices) {
    const { grandTotal } = getInvoiceTotal(inv);
    const current = map.get(inv.currency) ?? { cents: 0, count: 0 };
    current.cents += Math.round(grandTotal * 100);
    current.count += 1;
    map.set(inv.currency, current);
  }
  return Array.from(map.entries())
    .map(([currency, { cents, count }]) => ({ currency, amount: cents / 100, count }))
    .sort((a, b) => b.amount - a.amount);
}

/** Format quantity cleanly without trailing zeros (e.g., 2.00 -> 2, 2.50 -> 2.5). */
export function formatQuantity(qty: number): string {
  if (!Number.isFinite(qty)) return '0';
  return Number(qty.toFixed(4)).toString();
}
