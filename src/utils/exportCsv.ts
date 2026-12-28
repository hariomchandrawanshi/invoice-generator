import type { Invoice } from '../types/invoice';
import { getEffectiveStatus } from './dates';
import { getInvoiceTotal } from './money';

export function escapeCsvCell(value: string | number): string {
  const raw = String(value);
  const neutralized =
    typeof value === 'string' && /^([=+\-@\t\r]|\s+[=+\-@])/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/** Export a list of invoices as a clean spreadsheet-ready CSV file. */
export function exportInvoicesToCsv(invoices: Invoice[]): void {
  const headers = [
    'Invoice Number',
    'Status',
    'Client Name',
    'Company',
    'Client Email',
    'Issue Date',
    'Due Date',
    'Currency',
    'Subtotal',
    'Discount',
    'Tax Label',
    'Tax Rate (%)',
    'Tax Amount',
    'Grand Total',
  ];

  const rows = invoices.map((inv) => {
    const totals = getInvoiceTotal(inv);
    return [
      inv.invoiceNumber,
      getEffectiveStatus(inv),
      inv.client.name,
      inv.client.company,
      inv.client.email,
      inv.issueDate,
      inv.dueDate,
      inv.currency,
      totals.subtotal.toFixed(2),
      totals.discountAmount.toFixed(2),
      inv.taxLabel,
      inv.taxRate.toFixed(2),
      totals.taxAmount.toFixed(2),
      totals.grandTotal.toFixed(2),
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  anchor.href = url;
  anchor.download = `invoices-${stamp}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
