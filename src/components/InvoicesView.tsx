import { useMemo, useState } from 'react';
import { Download, FilePlus2, Plus, Search } from 'lucide-react';
import { en } from '../i18n/en';
import type { CurrencyCode, Invoice, SortOption, StatusFilter } from '../types/invoice';
import { getEffectiveStatus } from '../utils/dates';
import { exportInvoicesToCsv } from '../utils/exportCsv';
import { CURRENCY_LIST, getInvoiceTotal } from '../utils/money';
import { InvoiceTable } from './InvoiceTable';

interface InvoicesViewProps {
  invoices: Invoice[];
  onCreateInvoice: () => void;
  onView: (invoiceId: string) => void;
  onEdit: (invoiceId: string) => void;
  onDuplicate: (invoice: Invoice) => void;
  onTogglePaid: (invoice: Invoice) => void;
  onDownloadPdf: (invoice: Invoice) => void;
  onDelete: (invoice: Invoice) => void;
}

const FILTER_TABS: Array<{ id: StatusFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'draft', label: 'Draft' },
  { id: 'pending', label: 'Pending' },
  { id: 'paid', label: 'Paid' },
  { id: 'overdue', label: 'Overdue' },
];

export function InvoicesView({
  invoices,
  onCreateInvoice,
  onView,
  onEdit,
  onDuplicate,
  onTogglePaid,
  onDownloadPdf,
  onDelete,
}: InvoicesViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [currencyFilter, setCurrencyFilter] = useState<'all' | CurrencyCode>('all');
  const [sortBy, setSortBy] = useState<SortOption>('updated_desc');

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: invoices.length,
      draft: 0,
      pending: 0,
      paid: 0,
      overdue: 0,
    };
    for (const inv of invoices) {
      counts[getEffectiveStatus(inv)] += 1;
    }
    return counts;
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = invoices.filter((inv) => {
      if (statusFilter !== 'all' && getEffectiveStatus(inv) !== statusFilter) return false;
      if (currencyFilter !== 'all' && inv.currency !== currencyFilter) return false;
      if (!query) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(query) ||
        inv.client.name.toLowerCase().includes(query) ||
        inv.client.company.toLowerCase().includes(query) ||
        inv.client.email.toLowerCase().includes(query) ||
        inv.items.some((item) => item.description.toLowerCase().includes(query))
      );
    });

    list.sort((a, b) => {
      switch (sortBy) {
        case 'issue_desc':
          return b.issueDate.localeCompare(a.issueDate);
        case 'due_asc':
          return a.dueDate.localeCompare(b.dueDate);
        case 'amount_desc':
          return getInvoiceTotal(b).grandTotal - getInvoiceTotal(a).grandTotal;
        case 'number_desc':
          return b.invoiceNumber.localeCompare(a.invoiceNumber, undefined, { numeric: true });
        case 'updated_desc':
        default:
          return b.updatedAt.localeCompare(a.updatedAt);
      }
    });

    return list;
  }, [invoices, search, statusFilter, currencyFilter, sortBy]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[26px] font-semibold tracking-tight text-[#0F172A]">
            {en.nav.invoices}
          </h1>
          <p className="mt-1 text-[14px] text-[#4B5563]">
            {invoices.length === 0
              ? 'Manage, filter, duplicate, and export your saved invoices.'
              : `Showing ${filteredInvoices.length} of ${invoices.length} invoice${invoices.length === 1 ? '' : 's'}.`}
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          {filteredInvoices.length > 0 && (
            <button
              type="button"
              onClick={() => exportInvoicesToCsv(filteredInvoices)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-[13.5px] font-medium text-[#374151] bg-white border border-[#D1D5DB] hover:bg-[#F9FAFB] rounded-md transition-colors whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{en.actions.exportCsv}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onCreateInvoice}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-[13.5px] font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{en.actions.createInvoice}</span>
          </button>
        </div>
      </div>

      {/* Controls */}
      {invoices.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#F1F3F6] rounded-md overflow-x-auto max-w-full">
              {FILTER_TABS.map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-3 py-1.5 text-[12.5px] font-medium rounded transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                      active
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-[#4B5563] hover:text-[#111827]'
                    }`}
                  >
                    {tab.label} · {statusCounts[tab.id]}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1 sm:w-64">
                <Search
                  className="h-4 w-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search #, client, email, item..."
                  aria-label="Search invoices"
                  className="w-full pl-9 pr-3 py-2 text-[13.5px] bg-white border border-[#D1D5DB] rounded-md text-[#111827] placeholder:text-[#6B7280] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none"
                />
              </div>

              <select
                value={currencyFilter}
                onChange={(e) => setCurrencyFilter(e.target.value as 'all' | CurrencyCode)}
                aria-label="Filter by currency"
                className="px-3 py-2 text-[13.5px] bg-white border border-[#D1D5DB] rounded-md text-[#111827] focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="all">All currencies</option>
                {CURRENCY_LIST.map((cur) => (
                  <option key={cur.code} value={cur.code}>
                    {cur.code}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort invoices"
                className="px-3 py-2 text-[13.5px] bg-white border border-[#D1D5DB] rounded-md text-[#111827] focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="updated_desc">Recently updated</option>
                <option value="issue_desc">Newest issue date</option>
                <option value="due_asc">Soonest due date</option>
                <option value="amount_desc">Highest amount</option>
                <option value="number_desc">Invoice number</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Results */}
      {invoices.length === 0 ? (
        <div className="bg-white border border-[#E4E7EC] rounded-lg px-6 py-16 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[#F3F4F6] text-[#0F172A]">
            <FilePlus2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-[18px] font-semibold text-[#0F172A]">
            No invoices created yet
          </h2>
          <p className="mt-1.5 max-w-md mx-auto text-[14px] text-[#4B5563]">
            Create your first invoice to start tracking clients, due dates, and payments.
          </p>
          <button
            type="button"
            onClick={onCreateInvoice}
            className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 text-[13.5px] font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-md transition-colors"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{en.actions.createInvoice}</span>
          </button>
        </div>
      ) : filteredInvoices.length === 0 ? (
        <div className="bg-white border border-[#E4E7EC] rounded-lg px-6 py-12 text-center">
          <p className="text-[14px] text-[#4B5563]">
            No invoices match your active filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
              setCurrencyFilter('all');
            }}
            className="mt-3 text-[13.5px] font-medium text-[#1D4ED8] hover:underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <InvoiceTable
          invoices={filteredInvoices}
          onView={onView}
          onEdit={onEdit}
          onDuplicate={onDuplicate}
          onTogglePaid={onTogglePaid}
          onDownloadPdf={onDownloadPdf}
          onDelete={onDelete}
        />
      )}
    </div>
  );
}
