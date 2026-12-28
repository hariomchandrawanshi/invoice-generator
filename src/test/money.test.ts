import { describe, expect, it } from 'vitest';
import type { Invoice } from '../types/invoice';
import {
  calculateInvoiceTotals,
  calculateLineTotal,
  formatCurrency,
  formatCurrencyForPdf,
  formatQuantity,
  groupTotalsByCurrency,
  roundCurrency,
} from '../utils/money';

describe('roundCurrency', () => {
  it('rounds floating-point edge values accurately to 2 decimals', () => {
    expect(roundCurrency(1.005)).toBe(1.01);
    expect(roundCurrency(0.1 + 0.2)).toBe(0.3);
    expect(roundCurrency(-1.005)).toBe(-1.01);
    expect(roundCurrency(Number.NaN)).toBe(0);
    expect(roundCurrency(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe('calculateLineTotal', () => {
  it('calculates exact totals without binary float drift', () => {
    expect(calculateLineTotal({ quantity: 3, unitPrice: 19.99 })).toBe(59.97);
    expect(calculateLineTotal({ quantity: 2.5, unitPrice: 100.2 })).toBe(250.5);
    expect(calculateLineTotal({ quantity: 0.1, unitPrice: 0.2 })).toBe(0.02);
  });

  it('guards against negative or non-finite values', () => {
    expect(calculateLineTotal({ quantity: -2, unitPrice: 50 })).toBe(0);
    expect(calculateLineTotal({ quantity: 2, unitPrice: -50 })).toBe(0);
    expect(calculateLineTotal({ quantity: Number.NaN, unitPrice: 50 })).toBe(0);
  });
});

describe('calculateInvoiceTotals', () => {
  const baseItems = [
    { id: '1', description: 'UI Design', quantity: 24, unitPrice: 95 },
    { id: '2', description: 'Frontend Build', quantity: 16, unitPrice: 110 },
    { id: '3', description: 'QA Audit', quantity: 1, unitPrice: 450 },
  ];

  it('computes subtotal, percentage discount, tax, and grand total accurately', () => {
    const totals = calculateInvoiceTotals(baseItems, 'percentage', 5, 10);
    expect(totals).toEqual({
      subtotal: 4490,
      discountAmount: 224.5,
      taxableAmount: 4265.5,
      taxAmount: 426.55,
      grandTotal: 4692.05,
    });
  });

  it('computes fixed discount and applies tax on discounted amount', () => {
    const totals = calculateInvoiceTotals(
      [{ id: '1', description: 'Consulting', quantity: 2, unitPrice: 250 }],
      'fixed',
      100,
      18,
    );
    expect(totals).toEqual({
      subtotal: 500,
      discountAmount: 100,
      taxableAmount: 400,
      taxAmount: 72,
      grandTotal: 472,
    });
  });

  it('caps fixed discount at subtotal and clamps percentage discounts to 100%', () => {
    const fixedCapped = calculateInvoiceTotals(
      [{ id: '1', description: 'Task', quantity: 1, unitPrice: 50 }],
      'fixed',
      200,
      18,
    );
    expect(fixedCapped.discountAmount).toBe(50);
    expect(fixedCapped.taxAmount).toBe(0);
    expect(fixedCapped.grandTotal).toBe(0);

    const pctCapped = calculateInvoiceTotals(
      [{ id: '1', description: 'Task', quantity: 1, unitPrice: 80 }],
      'percentage',
      150,
      10,
    );
    expect(pctCapped.discountAmount).toBe(80);
    expect(pctCapped.grandTotal).toBe(0);
  });

  it('handles zero items cleanly', () => {
    expect(calculateInvoiceTotals([], 'percentage', 10, 18)).toEqual({
      subtotal: 0,
      discountAmount: 0,
      taxableAmount: 0,
      taxAmount: 0,
      grandTotal: 0,
    });
  });
});

describe('currency formatting', () => {
  it('formats supported currencies with locale-aware grouping for UI', () => {
    expect(formatCurrency(125000.5, 'INR')).toMatch(/₹.*1,25,000\.50/);
    expect(formatCurrency(1250.5, 'USD')).toBe('$1,250.50');
    expect(formatCurrency(1250.5, 'EUR')).toMatch(/€.*1,250\.50/);
    expect(formatCurrency(1250.5, 'GBP')).toBe('£1,250.50');
    expect(formatCurrency(1250.5, 'CAD')).toContain('1,250.50');
    expect(formatCurrency(1250.5, 'AUD')).toContain('1,250.50');
  });

  it('uses safe ASCII/ISO prefixes for jsPDF output without missing glyphs', () => {
    expect(formatCurrencyForPdf(125000.5, 'INR')).toBe('INR 1,25,000.50');
    expect(formatCurrencyForPdf(-250, 'INR')).toBe('-INR 250.00');
    expect(formatCurrencyForPdf(1250.5, 'USD')).toBe('$1,250.50');
    expect(formatCurrencyForPdf(1250.5, 'EUR')).toBe('EUR 1,250.50');
    expect(formatCurrencyForPdf(1250.5, 'GBP')).toBe('£1,250.50');
    expect(formatCurrencyForPdf(1250.5, 'CAD')).toBe('CA$1,250.50');
    expect(formatCurrencyForPdf(1250.5, 'AUD')).toBe('A$1,250.50');
  });
});

describe('groupTotalsByCurrency', () => {
  it('groups totals by currency without summing different currencies together', () => {
    const mockInvoices = [
      {
        currency: 'USD',
        items: [{ id: '1', description: 'a', quantity: 1, unitPrice: 100 }],
        discountType: 'percentage',
        discountValue: 0,
        taxRate: 0,
      },
      {
        currency: 'INR',
        items: [{ id: '2', description: 'b', quantity: 1, unitPrice: 5000 }],
        discountType: 'percentage',
        discountValue: 0,
        taxRate: 18,
      },
      {
        currency: 'USD',
        items: [{ id: '3', description: 'c', quantity: 2, unitPrice: 25 }],
        discountType: 'percentage',
        discountValue: 0,
        taxRate: 0,
      },
    ] as Invoice[];

    const grouped = groupTotalsByCurrency(mockInvoices);
    expect(grouped).toEqual([
      { currency: 'INR', amount: 5900, count: 1 },
      { currency: 'USD', amount: 150, count: 2 },
    ]);
  });
});

describe('formatQuantity', () => {
  it('strips unnecessary trailing decimal zeros', () => {
    expect(formatQuantity(2)).toBe('2');
    expect(formatQuantity(2.5)).toBe('2.5');
    expect(formatQuantity(1.25)).toBe('1.25');
    expect(formatQuantity(Number.NaN)).toBe('0');
  });
});
