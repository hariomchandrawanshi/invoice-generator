import { useMemo, useState } from 'react';
import { ArrowRight, FilePlus2, Plus, Search } from 'lucide-react';
import { en } from '../i18n/en';
import type { Invoice, StatusFilter } from '../types/invoice';
import { getEffectiveStatus } from '../utils/dates';
import { formatCurrency, groupTotalsByCurrency } from '../utils/money';
import { InvoiceTable } from './InvoiceTable';

interface DashboardViewProps {
  invoices: Invoice[];
  businessName: string;
  onCreateInvoice: () => void;
  onLoadSample: () => void;
  onViewAll: () => void;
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

export function DashboardView({
  invoices,
  businessName,
  onCreateInvoice,
  onLoadSample,
  onViewAll,
  onView,
  onEdit,
  onDuplicate,
  onTogglePaid,
  onDownloadPdf,
  onDelete,
}: DashboardViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const stats = useMemo(() => {
    const paid: Invoice[] = [];
    const pending: Invoice[] = [];
    const overdue: Invoice[] = [];
    const drafts: Invoice[] = [];

    for (const inv of invoices) {
      const effective = getEffectiveStatus(inv);
      if (effective === 'paid') paid.push(inv);
      else if (effective === 'overdue') overdue.push(inv);
      else if (effective === 'pending') pending.push(inv);
      else drafts.push(inv);
    }

    return {
      totalCount: invoices.length,
      draftCount: drafts.length,
      paidCount: paid.length,
      pendingCount: pending.length,
      overdueCount: overdue.length,
      paidTotals: groupTotalsByCurrency(paid),
      outstandingTotals: groupTotalsByCurrency([...pending, ...overdue]),
      overdueTotals: groupTotalsByCurrency(overdue),
    };
  }, [invoices]);

  const filteredRecent = useMemo(() => {
    const query = search.trim().toLowerCase();
    return [...invoices]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .filter((inv) => {
        if (statusFilter !== 'all' && getEffectiveStatus(inv) !== statusFilter) {
          return false;
        }
        if (!query) return true;
        return (
          inv.invoiceNumber.toLowerCase().includes(query) ||
          inv.client.name.toLowerCase().includes(query) ||
          inv.client.company.toLowerCase().includes(query) ||
          inv.client.email.toLowerCase().includes(query)
        );
      })
      .slice(0, 8);
  }, [invoices, search, statusFilter]);

  const formatTotalsSummary = (
    totals: Array<{ currency: Parameters<typeof formatCurrency>[1]; amount: number }>,
    fallback: string,
  ) => {
    if (totals.length === 0) return fallback;
    return totals
      .slice(0, 2)
      .map((entry) => formatCurrency(entry.amount, entry.currency))
      .join(' · ') + (totals.length > 2 ? ` (+${totals.length - 2})` : '');
  };

  const greeting = businessName.trim()
    ? `Welcome back, ${businessName.trim()}`
    : en.dashboard.welcome;

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[26px] sm:text-[28px] font-semibold tracking-tight text-[#0F172A] text-balance">
            {greeting}
          </h1>
          <p className="mt-1 text-[14.5px] text-[#4B5563]">
            {en.dashboard.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateInvoice}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-[13.5px] font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{en.actions.createInvoice}</span>
        </button>
      </div>

      {/* 4-Column Summary Strip (Single Elevation, Hairline Dividers) */}
      <section
        aria-label="Invoice summary statistics"
        className="bg-white border border-[#E4E7EC] rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E4E7EC]"
      >
        <div className="p-5 sm:p-6">
          <div className="text-[12.5px] font-medium text-[#6B7280]">
            {en.dashboard.totalInvoices}
          </div>
          <div className="mt-2 font-mono text-[28px] font-semibold text-[#0F172A] leading-none tabular-nums">
            {stats.totalCount}
          </div>
          <div className="mt-2 text-[12.5px] text-[#6B7280] tabular-nums">
            {stats.draftCount > 0
              ? `${stats.draftCount} draft${stats.draftCount === 1 ? '' : 's'}`
              : 'All saved records'}
          </div>
        </div>

        <div className="p-5 sm:p-6 border-l lg:border-l-0 border-[#E4E7EC]">
          <div className="text-[12.5px] font-medium text-[#6B7280]">
            {en.dashboard.paidInvoices}
          </div>
          <div className="mt-2 font-mono text-[28px] font-semibold text-[#15803D] leading-none tabular-nums">
            {stats.paidCount}
          </div>
          <div className="mt-2 font-mono text-[12.5px] text-[#4B5563] tabular-nums truncate">
            {formatTotalsSummary(stats.paidTotals, 'No payments recorded')}
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="text-[12.5px] font-medium text-[#6B7280]">
            {en.dashboard.pendingInvoices}
          </div>
          <div className="mt-2 font-mono text-[28px] font-semibold text-[#B45309] leading-none tabular-nums">
            {stats.pendingCount}
          </div>
          <div className="mt-2 font-mono text-[12.5px] text-[#4B5563] tabular-nums truncate">
            {formatTotalsSummary(stats.outstandingTotals, 'Nothing outstanding')}
          </div>
        </div>

        <div className="p-5 sm:p-6 border-l lg:border-l-0 border-[#E4E7EC]">
          <div className="text-[12.5px] font-medium text-[#6B7280]">
            {en.dashboard.overdueInvoices}
          </div>
          <div className="mt-2 font-mono text-[28px] font-semibold text-[#B91C1C] leading-none tabular-nums">
            {stats.overdueCount}
          </div>
          <div className="mt-2 font-mono text-[12.5px] text-[#4B5563] tabular-nums truncate">
            {formatTotalsSummary(stats.overdueTotals, 'None past due')}
          </div>
        </div>
      </section>

      {/* Recent Invoices or Empty State */}
      {invoices.length === 0 ? (
        <section className="bg-white border border-[#E4E7EC] rounded-lg px-6 py-16 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[#F3F4F6] text-[#0F172A]">
            <FilePlus2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-[18px] font-semibold text-[#0F172A]">
            {en.dashboard.emptyTitle}
          </h2>
          <p className="mt-1.5 max-w-md mx-auto text-[14px] leading-relaxed text-[#4B5563]">
            {en.dashboard.emptyBody}
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={onCreateInvoice}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-[13.5px] font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{en.actions.createInvoice}</span>
            </button>
            <button
              type="button"
              onClick={onLoadSample}
              className="inline-flex items-center justify-center px-4 py-2.5 text-[13.5px] font-medium text-[#374151] bg-white border border-[#D1D5DB] hover:bg-[#F9FAFB] rounded-md transition-colors whitespace-nowrap"
            >
              {en.actions.loadSample}
            </button>
          </div>
        </section>
      ) : (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-[17px] font-semibold text-[#0F172A]">
              {en.dashboard.recentInvoices}
            </h2>
            {invoices.length > 8 && (
              <button
                type="button"
                onClick={onViewAll}
                className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap self-start sm:self-auto"
              >
                <span>{en.dashboard.viewAll}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Search & Status Filter Toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative w-full lg:max-w-xs">
              <Search
                className="h-4 w-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search invoice # or client..."
                aria-label="Search recent invoices"
                className="w-full pl-9 pr-3 py-2 text-[13.5px] bg-white border border-[#D1D5DB] rounded-md text-[#111827] placeholder:text-[#6B7280] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none"
              />
            </div>

            <div
              className="flex items-center gap-1 p-1 bg-[#F1F3F6] rounded-md overflow-x-auto max-w-full"
              role="tablist"
              aria-label="Filter invoices by status"
            >
              {FILTER_TABS.map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-3 py-1.5 text-[12.5px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-[#4B5563] hover:text-[#111827]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredRecent.length === 0 ? (
            <div className="bg-white border border-[#E4E7EC] rounded-lg px-6 py-12 text-center">
              <p className="text-[14px] text-[#4B5563]">
                No invoices match the current search or filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                }}
                className="mt-3 text-[13.5px] font-medium text-[#1D4ED8] hover:underline"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <InvoiceTable
              invoices={filteredRecent}
              onView={onView}
              onEdit={onEdit}
              onDuplicate={onDuplicate}
              onTogglePaid={onTogglePaid}
              onDownloadPdf={onDownloadPdf}
              onDelete={onDelete}
            />
          )}
        </section>
      )}
    </div>
  );
}
