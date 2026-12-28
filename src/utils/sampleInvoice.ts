import type { AppSettings, Invoice } from '../types/invoice';
import { addDaysToIsoDate, formatInvoiceNumber, getTodayIsoDate } from './dates';
import { generateId } from '../services/storage';

/**
 * Generates an optional sample invoice when a user explicitly clicks "Try with a sample invoice".
 * Never loaded automatically on startup so dashboard statistics remain 100% authentic.
 */
export function buildSampleInvoice(settings: AppSettings): Invoice {
  const issueDate = getTodayIsoDate();
  const dueDate = addDaysToIsoDate(issueDate, 15);
  const nowIso = new Date().toISOString();

  return {
    id: generateId(),
    invoiceNumber: formatInvoiceNumber(
      settings.numbering.prefix,
      settings.numbering.nextNumber,
      settings.numbering.padding,
    ),
    issueDate,
    dueDate,
    currency: settings.defaultCurrency,
    paymentTerms: 'net_15',
    status: 'pending',
    paidAt: null,
    business: {
      name: settings.business.name || 'Northstar Design Studio',
      logoDataUrl: settings.business.logoDataUrl,
      email: settings.business.email || 'billing@northstar-example.com',
      phone: settings.business.phone || '+1 (555) 234-5678',
      website: settings.business.website || 'https://northstar-example.com',
      address: settings.business.address || '420 Market Street, Suite 300\nSan Francisco, CA 94105',
      taxId: settings.business.taxId || 'TAX-000000',
    },
    client: {
      name: 'Elena Brooks',
      company: 'Alder & Co.',
      email: 'accounts@alder-example.com',
      phone: '+1 (555) 987-6543',
      address: '88 Mercer Street\nNew York, NY 10012',
    },
    items: [
      {
        id: generateId(),
        description: 'Product UI Design & Design System Architecture',
        quantity: 24,
        unitPrice: 95,
      },
      {
        id: generateId(),
        description: 'Frontend Component Implementation (React & TypeScript)',
        quantity: 16,
        unitPrice: 110,
      },
      {
        id: generateId(),
        description: 'Responsive QA & Accessibility Audit',
        quantity: 1,
        unitPrice: 450,
      },
    ],
    discountType: 'percentage',
    discountValue: 5,
    taxLabel: settings.defaultTaxLabel || 'Tax',
    taxRate: settings.defaultTaxRate || 10,
    paymentInfo:
      settings.defaultPaymentInfo ||
      'Bank: Example Commerce Bank\nAccount Name: Northstar Design Studio\nRouting / SWIFT: EXAMPLE00\nReference: Include invoice number on transfer',
    notes:
      settings.defaultNotes ||
      'Thank you for your business. This is an editable sample invoice you can modify or delete at any time.',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}
