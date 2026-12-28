import type { Invoice } from '../types/invoice';

export interface InvoiceValidationErrors {
  invoiceNumber?: string;
  issueDate?: string;
  dueDate?: string;
  businessName?: string;
  businessEmail?: string;
  businessWebsite?: string;
  clientName?: string;
  clientEmail?: string;
  items?: string;
  discountValue?: string;
  taxRate?: string;
  itemErrors: Record<string, { description?: string; quantity?: string; unitPrice?: string }>;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  if (!value.trim()) return true;
  return EMAIL_RE.test(value.trim());
}

export function isValidUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    return Boolean(parsed.hostname && parsed.hostname.includes('.'));
  } catch {
    return false;
  }
}

export function validateInvoice(
  invoice: Invoice,
  existingInvoices: Invoice[],
): InvoiceValidationErrors {
  const errors: InvoiceValidationErrors = { itemErrors: {} };

  const num = invoice.invoiceNumber.trim();
  if (!num) {
    errors.invoiceNumber = 'Invoice number is required.';
  } else {
    const duplicate = existingInvoices.some(
      (inv) => inv.id !== invoice.id && inv.invoiceNumber.trim().toLowerCase() === num.toLowerCase(),
    );
    if (duplicate) {
      errors.invoiceNumber = `Invoice number "${num}" is already in use.`;
    }
  }

  if (!invoice.issueDate) {
    errors.issueDate = 'Issue date is required.';
  }

  if (!invoice.dueDate) {
    errors.dueDate = 'Due date is required.';
  } else if (invoice.issueDate && invoice.dueDate < invoice.issueDate) {
    errors.dueDate = 'Due date cannot be earlier than the issue date.';
  }

  if (!invoice.business.name.trim()) {
    errors.businessName = 'Your business or name is required.';
  }

  if (!isValidEmail(invoice.business.email)) {
    errors.businessEmail = 'Enter a valid business email address.';
  }

  if (!isValidUrl(invoice.business.website)) {
    errors.businessWebsite = 'Enter a valid website URL.';
  }

  if (!invoice.client.name.trim() && !invoice.client.company.trim()) {
    errors.clientName = 'Enter a client name or company name.';
  }

  if (!isValidEmail(invoice.client.email)) {
    errors.clientEmail = 'Enter a valid client email address.';
  }

  if (invoice.items.length === 0) {
    errors.items = 'Add at least one line item.';
  } else {
    for (const item of invoice.items) {
      const itemErr: { description?: string; quantity?: string; unitPrice?: string } = {};
      if (!item.description.trim()) {
        itemErr.description = 'Description required.';
      }
      if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
        itemErr.quantity = 'Must be > 0.';
      }
      if (!Number.isFinite(item.unitPrice) || item.unitPrice < 0) {
        itemErr.unitPrice = 'Must be ≥ 0.';
      }
      if (itemErr.description || itemErr.quantity || itemErr.unitPrice) {
        errors.itemErrors[item.id] = itemErr;
      }
    }
  }

  if (!Number.isFinite(invoice.discountValue) || invoice.discountValue < 0) {
    errors.discountValue = 'Discount cannot be negative.';
  } else if (invoice.discountType === 'percentage' && invoice.discountValue > 100) {
    errors.discountValue = 'Percentage discount cannot exceed 100%.';
  }

  if (!Number.isFinite(invoice.taxRate) || invoice.taxRate < 0 || invoice.taxRate > 100) {
    errors.taxRate = 'Tax rate must be between 0% and 100%.';
  }

  return errors;
}

export function hasValidationErrors(errors: InvoiceValidationErrors): boolean {
  const { itemErrors, ...topLevel } = errors;
  if (Object.values(topLevel).some(Boolean)) return true;
  return Object.keys(itemErrors).length > 0;
}
