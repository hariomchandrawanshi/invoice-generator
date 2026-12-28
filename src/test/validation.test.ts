import { describe, expect, it } from 'vitest';
import type { Invoice } from '../types/invoice';
import {
  hasValidationErrors,
  isValidEmail,
  isValidUrl,
  validateInvoice,
} from '../utils/validation';

function makeValidInvoice(overrides: Partial<Invoice> = {}): Invoice {
  return {
    id: 'inv-1',
    invoiceNumber: 'INV-0001',
    issueDate: '2026-12-01',
    dueDate: '2026-12-31',
    currency: 'USD',
    paymentTerms: 'net_30',
    status: 'pending',
    paidAt: null,
    business: {
      name: 'Example Studio',
      logoDataUrl: null,
      email: 'billing@example.com',
      phone: '+1 555 0100',
      website: 'https://example.com',
      address: '100 Main St',
      taxId: '',
    },
    client: {
      name: 'Taylor Client',
      company: 'Client Co',
      email: 'ap@client-example.com',
      phone: '',
      address: '',
    },
    items: [
      { id: 'item-1', description: 'Design sprint', quantity: 1, unitPrice: 1200 },
    ],
    discountType: 'percentage',
    discountValue: 10,
    taxLabel: 'Tax',
    taxRate: 18,
    paymentInfo: '',
    notes: '',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('email and URL helpers', () => {
  it('accepts blank optional values and rejects malformed inputs', () => {
    expect(isValidEmail('')).toBe(true);
    expect(isValidEmail('user@example.com')).toBe(true);
    expect(isValidEmail('not-an-email')).toBe(false);

    expect(isValidUrl('')).toBe(true);
    expect(isValidUrl('example.com')).toBe(true);
    expect(isValidUrl('https://example.com/studio')).toBe(true);
    expect(isValidUrl('not a url')).toBe(false);
    expect(isValidUrl('javascript:alert(1)')).toBe(false);
    expect(isValidUrl('data:text/html,evil.example')).toBe(false);
    expect(isValidUrl('ftp://files.example.com')).toBe(false);
    expect(isValidUrl('vbscript:msgbox(1)')).toBe(false);
  });
});

describe('validateInvoice', () => {
  it('passes for a complete valid invoice', () => {
    const errors = validateInvoice(makeValidInvoice(), []);
    expect(hasValidationErrors(errors)).toBe(false);
  });

  it('catches duplicate invoice numbers case-insensitively while allowing self on edit', () => {
    const existing = [makeValidInvoice({ id: 'other-id', invoiceNumber: 'inv-0001' })];
    const dupErrors = validateInvoice(makeValidInvoice({ id: 'new-id' }), existing);
    expect(dupErrors.invoiceNumber).toContain('already in use');

    const selfErrors = validateInvoice(makeValidInvoice({ id: 'other-id' }), existing);
    expect(selfErrors.invoiceNumber).toBeUndefined();
  });

  it('catches reversed dates, invalid contacts, invalid items, and out-of-range discounts/taxes', () => {
    const invalid = makeValidInvoice({
      invoiceNumber: '',
      issueDate: '2026-12-20',
      dueDate: '2026-12-10',
      business: {
        name: '',
        logoDataUrl: null,
        email: 'bad',
        phone: '',
        website: 'bad url',
        address: '',
        taxId: '',
      },
      client: { name: '', company: '', email: 'nope', phone: '', address: '' },
      items: [{ id: 'i1', description: '', quantity: 0, unitPrice: -10 }],
      discountType: 'percentage',
      discountValue: 120,
      taxRate: 105,
    });

    const errors = validateInvoice(invalid, []);
    expect(hasValidationErrors(errors)).toBe(true);
    expect(errors.invoiceNumber).toBeDefined();
    expect(errors.dueDate).toBeDefined();
    expect(errors.businessName).toBeDefined();
    expect(errors.businessEmail).toBeDefined();
    expect(errors.businessWebsite).toBeDefined();
    expect(errors.clientName).toBeDefined();
    expect(errors.clientEmail).toBeDefined();
    expect(errors.discountValue).toBeDefined();
    expect(errors.taxRate).toBeDefined();
    expect(errors.itemErrors['i1']?.description).toBeDefined();
    expect(errors.itemErrors['i1']?.quantity).toBeDefined();
    expect(errors.itemErrors['i1']?.unitPrice).toBeDefined();
  });

  it('requires at least one line item', () => {
    const errors = validateInvoice(makeValidInvoice({ items: [] }), []);
    expect(errors.items).toBeDefined();
    expect(hasValidationErrors(errors)).toBe(true);
  });
});
