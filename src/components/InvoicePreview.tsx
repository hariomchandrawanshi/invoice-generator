import type { Invoice } from '../types/invoice';
import { en } from '../i18n/en';
import {
  formatDisplayDate,
  getDaysOverdue,
  getEffectiveStatus,
  getPaymentTermLabel,
} from '../utils/dates';
import {
  calculateLineTotal,
  formatCurrency,
  formatQuantity,
  getInvoiceTotal,
} from '../utils/money';

interface InvoicePreviewProps {
  invoice: Invoice;
  compact?: boolean;
}

/**
 * Crisp A4-proportioned invoice sheet preview.
 * Mirrors the exact hierarchy exported to PDF and printed via @media print.
 */
export function InvoicePreview({ invoice, compact = false }: InvoicePreviewProps) {
  const totals = getInvoiceTotal(invoice);
  const effectiveStatus = getEffectiveStatus(invoice);
  const daysOverdue = getDaysOverdue(invoice);

  const statusTextColor =
    effectiveStatus === 'paid'
      ? 'text-[#15803D]'
      : effectiveStatus === 'overdue'
        ? 'text-[#B91C1C]'
        : effectiveStatus === 'pending'
          ? 'text-[#B45309]'
          : 'text-[#4B5563]';

  const padClass = compact ? 'p-6 sm:p-8' : 'p-8 sm:p-12';

  return (
    <article
      className={`invoice-sheet print-only-container w-full bg-white border border-[#E4E7EC] rounded-lg shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.04)] text-[#111827] ${padClass}`}
      aria-label={`Invoice preview ${invoice.invoiceNumber}`}
    >
      {/* Header: Business Branding + Invoice Title */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-7 border-b border-[#E4E7EC]">
        <div className="space-y-3 min-w-0">
          {invoice.business.logoDataUrl && (
            <div className="max-w-[160px] max-h-[56px]">
              <img
                src={invoice.business.logoDataUrl}
                alt={`${invoice.business.name || 'Business'} logo`}
                className="max-h-[52px] w-auto object-contain"
              />
            </div>
          )}
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0F172A] tracking-tight break-words">
              {invoice.business.name.trim() || 'Your Business Name'}
            </h2>
            <div className="mt-1.5 space-y-0.5 text-[13px] leading-relaxed text-[#4B5563]">
              {invoice.business.address.trim() && (
                <p className="whitespace-pre-line break-words">{invoice.business.address}</p>
              )}
              {invoice.business.email.trim() && <p className="break-all">{invoice.business.email}</p>}
              {invoice.business.phone.trim() && <p>{invoice.business.phone}</p>}
              {invoice.business.website.trim() && (
                <p className="break-all">{invoice.business.website}</p>
              )}
              {invoice.business.taxId.trim() && (
                <p className="text-[#6B7280] pt-0.5 font-mono text-[12px]">
                  Tax ID: {invoice.business.taxId}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="sm:text-right shrink-0">
          <div className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#0F172A]">
            {en.invoice.heading}
          </div>
          <div className="mt-1 font-mono text-[14px] font-medium text-[#111827] tabular-nums">
            #{invoice.invoiceNumber || 'DRAFT'}
          </div>
          <div className={`mt-1.5 text-[12px] font-semibold tracking-wide ${statusTextColor}`}>
            {en.status[effectiveStatus]}
            {effectiveStatus === 'overdue' && daysOverdue > 0
              ? ` · ${daysOverdue} day${daysOverdue === 1 ? '' : 's'} late`
              : ''}
          </div>
        </div>
      </div>

      {/* Bill To & Key Dates */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-7">
        <div className="min-w-0">
          <div className="text-[11px] font-medium tracking-wide text-[#6B7280] mb-2">
            {en.invoice.billTo}
          </div>
          <div className="text-[15px] font-semibold text-[#111827] break-words">
            {invoice.client.company.trim() || invoice.client.name.trim() || 'Client Name'}
          </div>
          <div className="mt-1 space-y-0.5 text-[13px] leading-relaxed text-[#4B5563]">
            {invoice.client.company.trim() && invoice.client.name.trim() && (
              <p className="break-words">{invoice.client.name}</p>
            )}
            {invoice.client.address.trim() && (
              <p className="whitespace-pre-line break-words">{invoice.client.address}</p>
            )}
            {invoice.client.email.trim() && <p className="break-all">{invoice.client.email}</p>}
            {invoice.client.phone.trim() && <p>{invoice.client.phone}</p>}
          </div>
        </div>

        <div className="sm:justify-self-end w-full sm:w-auto min-w-[210px]">
          <dl className="space-y-2 text-[13px]">
            <div className="flex items-center justify-between gap-6">
              <dt className="text-[#6B7280]">{en.invoice.issueDate}</dt>
              <dd className="font-medium text-[#111827] tabular-nums">
                {formatDisplayDate(invoice.issueDate)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-6">
              <dt className="text-[#6B7280]">{en.invoice.dueDate}</dt>
              <dd className="font-medium text-[#111827] tabular-nums">
                {formatDisplayDate(invoice.dueDate)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-6">
              <dt className="text-[#6B7280]">{en.invoice.paymentTerms}</dt>
              <dd className="font-medium text-[#111827]">
                {getPaymentTermLabel(invoice.paymentTerms)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-6">
              <dt className="text-[#6B7280]">{en.invoice.currency}</dt>
              <dd className="font-mono text-[12px] font-medium text-[#111827]">
                {invoice.currency}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Itemized Table */}
      <div className="overflow-x-auto -mx-2 px-2">
        <table className="w-full border-collapse text-left min-w-[420px]">
          <thead>
            <tr className="border-y border-[#E4E7EC] bg-[#F7F8FA]">
              <th className="py-2.5 px-3 text-[12px] font-semibold text-[#4B5563]">
                {en.invoice.description}
              </th>
              <th className="py-2.5 px-3 text-[12px] font-semibold text-[#4B5563] text-right w-20">
                {en.invoice.quantity}
              </th>
              <th className="py-2.5 px-3 text-[12px] font-semibold text-[#4B5563] text-right w-32">
                {en.invoice.unitPrice}
              </th>
              <th className="py-2.5 px-3 text-[12px] font-semibold text-[#4B5563] text-right w-32">
                {en.invoice.amount}
              </th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-8 px-3 text-center text-[13px] text-[#6B7280]">
                  Add line items to preview charges.
                </td>
              </tr>
            ) : (
              invoice.items.map((item) => {
                const lineTotal = calculateLineTotal(item);
                return (
                  <tr key={item.id} className="border-b border-[#E4E7EC]">
                    <td className="py-3 px-3 text-[13.5px] text-[#111827] align-top break-words whitespace-pre-line">
                      {item.description.trim() || 'Untitled item'}
                    </td>
                    <td className="py-3 px-3 text-[13.5px] text-[#4B5563] text-right align-top font-mono tabular-nums">
                      {formatQuantity(item.quantity)}
                    </td>
                    <td className="py-3 px-3 text-[13.5px] text-[#4B5563] text-right align-top font-mono tabular-nums whitespace-nowrap">
                      {formatCurrency(item.unitPrice, invoice.currency)}
                    </td>
                    <td className="py-3 px-3 text-[13.5px] font-medium text-[#111827] text-right align-top font-mono tabular-nums whitespace-nowrap">
                      {formatCurrency(lineTotal, invoice.currency)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Totals Breakdown */}
      <div className="flex justify-end pt-6 pb-8">
        <dl className="w-full max-w-[300px] space-y-2.5 text-[13.5px]">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-[#4B5563]">{en.invoice.subtotal}</dt>
            <dd className="font-mono tabular-nums text-[#111827]">
              {formatCurrency(totals.subtotal, invoice.currency)}
            </dd>
          </div>

          {totals.discountAmount > 0 && (
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[#4B5563]">
                {en.invoice.discount}
                {invoice.discountType === 'percentage' ? ` (${invoice.discountValue}%)` : ''}
              </dt>
              <dd className="font-mono tabular-nums text-[#15803D]">
                -{formatCurrency(totals.discountAmount, invoice.currency)}
              </dd>
            </div>
          )}

          {invoice.taxRate > 0 && (
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[#4B5563]">
                {invoice.taxLabel.trim() || en.invoice.tax} ({invoice.taxRate}%)
              </dt>
              <dd className="font-mono tabular-nums text-[#111827]">
                {formatCurrency(totals.taxAmount, invoice.currency)}
              </dd>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 pt-3 border-t-2 border-[#0F172A]">
            <dt className="font-display text-[14px] font-semibold text-[#0F172A]">
              {effectiveStatus === 'paid' ? en.invoice.totalPaid : en.invoice.total}
            </dt>
            <dd className="font-mono text-[16px] font-semibold tabular-nums text-[#0F172A]">
              {formatCurrency(totals.grandTotal, invoice.currency)}
            </dd>
          </div>
        </dl>
      </div>

      {/* Payment Info & Notes */}
      {(invoice.paymentInfo.trim() || invoice.notes.trim()) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 border-t border-[#E4E7EC]">
          {invoice.paymentInfo.trim() && (
            <div>
              <h3 className="text-[11px] font-medium tracking-wide text-[#6B7280] mb-1.5">
                {en.invoice.paymentInfo}
              </h3>
              <p className="text-[12.5px] leading-relaxed text-[#4B5563] whitespace-pre-line break-words">
                {invoice.paymentInfo}
              </p>
            </div>
          )}
          {invoice.notes.trim() && (
            <div>
              <h3 className="text-[11px] font-medium tracking-wide text-[#6B7280] mb-1.5">
                {en.invoice.notes}
              </h3>
              <p className="text-[12.5px] leading-relaxed text-[#4B5563] whitespace-pre-line break-words">
                {invoice.notes}
              </p>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
