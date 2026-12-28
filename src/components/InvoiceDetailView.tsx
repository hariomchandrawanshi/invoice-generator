import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Pencil,
  Printer,
  Trash2,
} from 'lucide-react';
import { en } from '../i18n/en';
import type { Invoice } from '../types/invoice';
import { getDaysOverdue, getEffectiveStatus } from '../utils/dates';
import { InvoicePreview } from './InvoicePreview';
import { StatusLabel } from './StatusLabel';

interface InvoiceDetailViewProps {
  invoice: Invoice;
  onBack: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onTogglePaid: () => void;
  onDownloadPdf: () => void;
  onDelete: () => void;
}

export function InvoiceDetailView({
  invoice,
  onBack,
  onEdit,
  onDuplicate,
  onTogglePaid,
  onDownloadPdf,
  onDelete,
}: InvoiceDetailViewProps) {
  const effectiveStatus = getEffectiveStatus(invoice);
  const daysOverdue = getDaysOverdue(invoice);

  return (
    <div className="space-y-6">
      {/* Toolbar (hidden when printing A4) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#4B5563] hover:text-[#0F172A] transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{en.actions.back}</span>
          </button>
          <span className="text-[#CBD5E1]" aria-hidden="true">/</span>
          <h1 className="font-mono text-[19px] font-semibold text-[#0F172A] tabular-nums">
            {invoice.invoiceNumber}
          </h1>
          <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
          <StatusLabel status={effectiveStatus} daysOverdue={daysOverdue} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTogglePaid}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13.5px] font-medium text-[#374151] bg-white border border-[#D1D5DB] hover:bg-[#F9FAFB] rounded-md transition-colors whitespace-nowrap"
          >
            {invoice.status === 'paid' ? (
              <>
                <Clock className="h-4 w-4" aria-hidden="true" />
                <span>{en.actions.markPending}</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                <span>{en.actions.markPaid}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13.5px] font-medium text-[#374151] bg-white border border-[#D1D5DB] hover:bg-[#F9FAFB] rounded-md transition-colors whitespace-nowrap"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            <span>{en.actions.edit}</span>
          </button>

          <button
            type="button"
            onClick={onDuplicate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13.5px] font-medium text-[#374151] bg-white border border-[#D1D5DB] hover:bg-[#F9FAFB] rounded-md transition-colors whitespace-nowrap"
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
            <span>{en.actions.duplicate}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13.5px] font-medium text-[#374151] bg-white border border-[#D1D5DB] hover:bg-[#F9FAFB] rounded-md transition-colors whitespace-nowrap"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>{en.actions.printA4}</span>
          </button>

          <button
            type="button"
            onClick={onDownloadPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-[13.5px] font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-md transition-colors whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{en.actions.downloadPdf}</span>
          </button>

          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete invoice ${invoice.invoiceNumber}`}
            className="p-2 text-[#6B7280] hover:text-[#B91C1C] hover:bg-[#FEF2F2] border border-transparent hover:border-[#FECACA] rounded-md transition-colors"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Centered A4 Invoice Sheet */}
      <div className="max-w-[820px] mx-auto">
        <InvoicePreview invoice={invoice} />
      </div>
    </div>
  );
}
