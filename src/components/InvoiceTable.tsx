import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { Invoice } from '../types/invoice';
import {
  formatDisplayDate,
  getDaysOverdue,
  getEffectiveStatus,
} from '../utils/dates';
import { formatCurrency, getInvoiceTotal } from '../utils/money';
import { StatusLabel } from './StatusLabel';

interface InvoiceTableProps {
  invoices: Invoice[];
  onView: (invoiceId: string) => void;
  onEdit: (invoiceId: string) => void;
  onDuplicate: (invoice: Invoice) => void;
  onTogglePaid: (invoice: Invoice) => void;
  onDownloadPdf: (invoice: Invoice) => void;
  onDelete: (invoice: Invoice) => void;
}

export function InvoiceTable({
  invoices,
  onView,
  onEdit,
  onDuplicate,
  onTogglePaid,
  onDownloadPdf,
  onDelete,
}: InvoiceTableProps) {
  return (
    <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
      {/* Desktop Table View */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E4E7EC] bg-[#F9FAFB] text-[12px] font-semibold text-[#4B5563]">
              <th className="py-2.5 pl-5 pr-3 whitespace-nowrap">Invoice</th>
              <th className="py-2.5 px-3">Client</th>
              <th className="py-2.5 px-3 whitespace-nowrap">Issued</th>
              <th className="py-2.5 px-3 whitespace-nowrap">Due</th>
              <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">Amount</th>
              <th className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC] text-[13.5px]">
            {invoices.map((inv) => {
              const status = getEffectiveStatus(inv);
              const daysOverdue = getDaysOverdue(inv);
              const totals = getInvoiceTotal(inv);
              const clientDisplay =
                inv.client.company.trim() || inv.client.name.trim() || 'Unnamed client';
              const clientSecondary =
                inv.client.company.trim() && inv.client.name.trim() ? inv.client.name : '';

              return (
                <tr
                  key={inv.id}
                  tabIndex={0}
                  onClick={() => onView(inv.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onView(inv.id);
                    }
                  }}
                  className="group cursor-pointer hover:bg-[#F9FAFB] focus-visible:bg-[#F9FAFB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1D4ED8]/40 transition-colors"
                >
                  <td className="py-3 pl-5 pr-3 font-mono text-[13px] font-medium text-[#0F172A] whitespace-nowrap tabular-nums">
                    {inv.invoiceNumber}
                  </td>
                  <td className="py-3 px-3 max-w-[240px]">
                    <div className="font-medium text-[#111827] truncate">{clientDisplay}</div>
                    {clientSecondary && (
                      <div className="text-[12px] text-[#6B7280] truncate">{clientSecondary}</div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-[#4B5563] whitespace-nowrap tabular-nums">
                    {formatDisplayDate(inv.issueDate)}
                  </td>
                  <td className="py-3 px-3 text-[#4B5563] whitespace-nowrap tabular-nums">
                    {formatDisplayDate(inv.dueDate)}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <StatusLabel status={status} daysOverdue={daysOverdue} />
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-medium text-[#111827] whitespace-nowrap tabular-nums">
                    {formatCurrency(totals.grandTotal, inv.currency)}
                  </td>
                  <td
                    className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center justify-end gap-0.5">
                      <button
                        type="button"
                        onClick={() => onTogglePaid(inv)}
                        title={inv.status === 'paid' ? 'Mark as pending' : 'Mark as paid'}
                        aria-label={inv.status === 'paid' ? `Mark ${inv.invoiceNumber} as pending` : `Mark ${inv.invoiceNumber} as paid`}
                        className="p-2 text-[#6B7280] hover:text-[#15803D] hover:bg-[#F3F4F6] rounded-md transition-colors"
                      >
                        {inv.status === 'paid' ? (
                          <Clock className="h-4 w-4" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(inv.id)}
                        title="Edit invoice"
                        aria-label={`Edit ${inv.invoiceNumber}`}
                        className="p-2 text-[#6B7280] hover:text-[#0F172A] hover:bg-[#F3F4F6] rounded-md transition-colors"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicate(inv)}
                        title="Duplicate invoice"
                        aria-label={`Duplicate ${inv.invoiceNumber}`}
                        className="p-2 text-[#6B7280] hover:text-[#0F172A] hover:bg-[#F3F4F6] rounded-md transition-colors"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDownloadPdf(inv)}
                        title="Download PDF"
                        aria-label={`Download PDF for ${inv.invoiceNumber}`}
                        className="p-2 text-[#6B7280] hover:text-[#1D4ED8] hover:bg-[#F3F4F6] rounded-md transition-colors"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(inv)}
                        title="Delete invoice"
                        aria-label={`Delete ${inv.invoiceNumber}`}
                        className="p-2 text-[#6B7280] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-md transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile List View */}
      <div className="md:hidden divide-y divide-[#E4E7EC]">
        {invoices.map((inv) => {
          const status = getEffectiveStatus(inv);
          const daysOverdue = getDaysOverdue(inv);
          const totals = getInvoiceTotal(inv);
          const clientDisplay =
            inv.client.company.trim() || inv.client.name.trim() || 'Unnamed client';

          return (
            <div
              key={inv.id}
              onClick={() => onView(inv.id)}
              className="p-4 active:bg-[#F9FAFB] transition-colors cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono text-[13px] font-medium text-[#0F172A]">
                    {inv.invoiceNumber}
                  </div>
                  <div className="text-[14px] font-medium text-[#111827] truncate mt-0.5">
                    {clientDisplay}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-[14px] font-semibold text-[#111827] tabular-nums">
                    {formatCurrency(totals.grandTotal, inv.currency)}
                  </div>
                  <div className="mt-1 flex justify-end">
                    <StatusLabel status={status} daysOverdue={daysOverdue} />
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 text-[12.5px] text-[#6B7280]">
                <span className="tabular-nums">Due {formatDisplayDate(inv.dueDate)}</span>
                <div
                  className="flex items-center gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => onTogglePaid(inv)}
                    aria-label={inv.status === 'paid' ? 'Mark pending' : 'Mark paid'}
                    className="p-2 text-[#6B7280] hover:text-[#15803D] rounded-md"
                  >
                    {inv.status === 'paid' ? (
                      <Clock className="h-4 w-4" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onEdit(inv.id)}
                    aria-label="Edit invoice"
                    className="p-2 text-[#6B7280] hover:text-[#0F172A] rounded-md"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownloadPdf(inv)}
                    aria-label="Download PDF"
                    className="p-2 text-[#6B7280] hover:text-[#1D4ED8] rounded-md"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(inv)}
                    aria-label="Delete invoice"
                    className="p-2 text-[#6B7280] hover:text-[#B91C1C] rounded-md"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
