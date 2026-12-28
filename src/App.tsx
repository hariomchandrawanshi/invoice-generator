import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FilePlus2,
  FileText,
  LayoutDashboard,
  Menu,
  Plus,
  Settings,
  X,
} from 'lucide-react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardView } from './components/DashboardView';
import { InvoiceDetailView } from './components/InvoiceDetailView';
import { InvoiceEditor } from './components/InvoiceEditor';
import { InvoicesView } from './components/InvoicesView';
import { SettingsView } from './components/SettingsView';
import { Toast, type ToastMessage } from './components/Toast';
import { en } from './i18n/en';
import { downloadInvoicePdf } from './services/pdf';
import {
  clearWorkspace,
  createDefaultWorkspace,
  generateId,
  loadWorkspace,
  saveWorkspace,
} from './services/storage';
import type {
  AppSettings,
  AppView,
  Invoice,
  PersistedWorkspace,
} from './types/invoice';
import { addDaysToIsoDate, calculateDueDate, formatInvoiceNumber, getTodayIsoDate } from './utils/dates';
import { buildSampleInvoice } from './utils/sampleInvoice';

type ConfirmState =
  | { kind: 'delete_invoice'; invoice: Invoice }
  | { kind: 'clear_all' }
  | { kind: 'discard_changes'; nextView: AppView }
  | null;

const NAV_ITEMS: Array<{
  id: 'dashboard' | 'invoices' | 'create' | 'settings';
  label: string;
  Icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: en.nav.dashboard, Icon: LayoutDashboard },
  { id: 'invoices', label: en.nav.invoices, Icon: FileText },
  { id: 'create', label: en.nav.create, Icon: FilePlus2 },
  { id: 'settings', label: en.nav.settings, Icon: Settings },
];

export default function App() {
  const [initialLoad] = useState(() => loadWorkspace());
  const [workspace, setWorkspace] = useState<PersistedWorkspace>(initialLoad.workspace);
  const [storageWarning, setStorageWarning] = useState<string | null>(initialLoad.error);
  const [view, setView] = useState<AppView>({ name: 'dashboard' });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [editorDirty, setEditorDirty] = useState(false);

  const notify = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ id: generateId(), kind, text });
  }, []);

  // Persist workspace safely whenever it changes
  const persistNext = useCallback(
    (next: PersistedWorkspace) => {
      setWorkspace(next);
      const result = saveWorkspace(next);
      if (!result.ok && result.error) {
        setStorageWarning(result.error);
        notify('error', result.error);
      } else {
        setStorageWarning(null);
      }
    },
    [notify],
  );

  // Close mobile menu when pressing Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  const applyNavigation = useCallback((nextView: AppView) => {
    setView(nextView);
    setEditorDirty(false);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const navigate = useCallback(
    (nextView: AppView) => {
      if ((view.name === 'create' || view.name === 'edit') && editorDirty) {
        setMobileMenuOpen(false);
        setConfirmState({ kind: 'discard_changes', nextView });
        return;
      }
      applyNavigation(nextView);
    },
    [view.name, editorDirty, applyNavigation],
  );

  const handleSaveInvoice = useCallback(
    (invoice: Invoice, options?: { openPreview?: boolean }) => {
      const exists = workspace.invoices.some((inv) => inv.id === invoice.id);
      const nextInvoices = exists
        ? workspace.invoices.map((inv) => (inv.id === invoice.id ? invoice : inv))
        : [invoice, ...workspace.invoices];

      // Auto-increment sequence when creating a new invoice using the configured prefix
      let nextSettings = workspace.settings;
      if (!exists) {
        const { prefix, nextNumber } = workspace.settings.numbering;
        let bumpedNext = nextNumber;
        const expected = formatInvoiceNumber(prefix, nextNumber, workspace.settings.numbering.padding);
        if (invoice.invoiceNumber === expected) {
          bumpedNext = nextNumber + 1;
        } else if (invoice.invoiceNumber.startsWith(prefix)) {
          const suffix = invoice.invoiceNumber.slice(prefix.length);
          if (/^\d+$/.test(suffix)) {
            const parsed = parseInt(suffix, 10);
            if (Number.isFinite(parsed) && parsed >= nextNumber) {
              bumpedNext = parsed + 1;
            }
          }
        }
        if (bumpedNext !== nextNumber) {
          nextSettings = {
            ...workspace.settings,
            numbering: {
              ...workspace.settings.numbering,
              nextNumber: bumpedNext,
            },
          };
        }
      }

      persistNext({
        ...workspace,
        invoices: nextInvoices,
        settings: nextSettings,
      });

      notify('success', exists ? `Saved changes to ${invoice.invoiceNumber}.` : `Created ${invoice.invoiceNumber}.`);

      setEditorDirty(false);
      if (options?.openPreview) {
        applyNavigation({ name: 'view', invoiceId: invoice.id });
      } else if (!exists) {
        applyNavigation({ name: 'invoices' });
      }
    },
    [workspace, persistNext, notify, applyNavigation],
  );

  const handleDuplicateInvoice = useCallback(
    (source: Invoice) => {
      const today = getTodayIsoDate();
      const nowIso = new Date().toISOString();
      const nextNum = formatInvoiceNumber(
        workspace.settings.numbering.prefix,
        workspace.settings.numbering.nextNumber,
        workspace.settings.numbering.padding,
      );

      // Avoid collisions if user manually created that number before
      let seq = workspace.settings.numbering.nextNumber;
      let candidate = nextNum;
      while (
        workspace.invoices.some(
          (inv) => inv.invoiceNumber.toLowerCase() === candidate.toLowerCase(),
        )
      ) {
        seq += 1;
        candidate = formatInvoiceNumber(
          workspace.settings.numbering.prefix,
          seq,
          workspace.settings.numbering.padding,
        );
      }

      const computedDue =
        calculateDueDate(today, source.paymentTerms) ?? addDaysToIsoDate(today, 30);

      const duplicated: Invoice = {
        ...source,
        id: generateId(),
        invoiceNumber: candidate,
        issueDate: today,
        dueDate: computedDue,
        status: 'draft',
        paidAt: null,
        business: { ...source.business },
        client: { ...source.client },
        items: source.items.map((item) => ({ ...item, id: generateId() })),
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      persistNext({
        ...workspace,
        invoices: [duplicated, ...workspace.invoices],
        settings: {
          ...workspace.settings,
          numbering: { ...workspace.settings.numbering, nextNumber: seq + 1 },
        },
      });
      notify('success', `Duplicated as ${duplicated.invoiceNumber}.`);
      navigate({ name: 'edit', invoiceId: duplicated.id });
    },
    [workspace, persistNext, notify, navigate],
  );

  const handleTogglePaid = useCallback(
    (invoice: Invoice) => {
      const markingPaid = invoice.status !== 'paid';
      const nowIso = new Date().toISOString();
      const updated: Invoice = {
        ...invoice,
        status: markingPaid ? 'paid' : 'pending',
        paidAt: markingPaid ? nowIso : null,
        updatedAt: nowIso,
      };
      persistNext({
        ...workspace,
        invoices: workspace.invoices.map((inv) => (inv.id === invoice.id ? updated : inv)),
      });
      notify(
        'success',
        markingPaid
          ? `${invoice.invoiceNumber} marked as paid.`
          : `${invoice.invoiceNumber} marked as pending.`,
      );
    },
    [workspace, persistNext, notify],
  );

  const handleDownloadPdf = useCallback(
    async (invoice: Invoice) => {
      try {
        await downloadInvoicePdf(invoice);
        notify('success', `Downloaded PDF for ${invoice.invoiceNumber || 'invoice'}.`);
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'PDF generation failed.');
      }
    },
    [notify],
  );

  const handleLoadSample = useCallback(() => {
    const sample = buildSampleInvoice(workspace.settings);
    persistNext({
      ...workspace,
      invoices: [sample, ...workspace.invoices],
      settings: {
        ...workspace.settings,
        numbering: {
          ...workspace.settings.numbering,
          nextNumber: workspace.settings.numbering.nextNumber + 1,
        },
      },
    });
    notify('success', `Sample invoice ${sample.invoiceNumber} created. You can edit or delete it anytime.`);
    navigate({ name: 'view', invoiceId: sample.id });
  }, [workspace, persistNext, notify, navigate]);

  const handleSaveSettings = useCallback(
    (nextSettings: AppSettings) => {
      persistNext({
        ...workspace,
        settings: nextSettings,
      });
      notify('success', 'Settings saved.');
    },
    [workspace, persistNext, notify],
  );

  const handleImportWorkspace = useCallback(
    (imported: PersistedWorkspace) => {
      persistNext(imported);
      notify(
        'success',
        `Imported ${imported.invoices.length} invoice${imported.invoices.length === 1 ? '' : 's'}.`,
      );
    },
    [persistNext, notify],
  );

  const handleConfirmAction = () => {
    if (!confirmState) return;

    if (confirmState.kind === 'delete_invoice') {
      const target = confirmState.invoice;
      persistNext({
        ...workspace,
        invoices: workspace.invoices.filter((inv) => inv.id !== target.id),
      });
      if (
        (view.name === 'view' || view.name === 'edit') &&
        view.invoiceId === target.id
      ) {
        navigate({ name: 'invoices' });
      }
      notify('success', `Deleted ${target.invoiceNumber}.`);
    } else if (confirmState.kind === 'clear_all') {
      clearWorkspace();
      setWorkspace(createDefaultWorkspace());
      setStorageWarning(null);
      applyNavigation({ name: 'dashboard' });
      notify('success', 'All local invoices and settings cleared.');
    } else if (confirmState.kind === 'discard_changes') {
      applyNavigation(confirmState.nextView);
    }

    setConfirmState(null);
  };

  const activeInvoice = useMemo(() => {
    if (view.name === 'edit' || view.name === 'view') {
      return workspace.invoices.find((inv) => inv.id === view.invoiceId) ?? null;
    }
    return null;
  }, [view, workspace.invoices]);

  const activeNavId =
    view.name === 'create'
      ? 'create'
      : view.name === 'settings'
        ? 'settings'
        : view.name === 'dashboard'
          ? 'dashboard'
          : 'invoices';

  const breadcrumbLabel =
    view.name === 'dashboard'
      ? 'Dashboard'
      : view.name === 'invoices'
        ? 'Invoices'
        : view.name === 'create'
          ? 'Create Invoice'
          : view.name === 'settings'
            ? 'Settings'
            : view.name === 'edit'
              ? `Invoices / Edit ${activeInvoice?.invoiceNumber ?? ''}`
              : `Invoices / ${activeInvoice?.invoiceNumber ?? ''}`;

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand Wordmark */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#E4E7EC]">
        <button
          type="button"
          onClick={() => navigate({ name: 'dashboard' })}
          className="font-display text-[17px] font-bold tracking-tight text-[#0F172A] whitespace-nowrap"
        >
          {en.brand.name}
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-[#6B7280] hover:text-[#111827] rounded-md"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav className="flex-1 p-3 space-y-1" aria-label="Main navigation">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeNavId === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate({ name: id })}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-[13.5px] font-medium rounded-md transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#F1F3F6] text-[#0F172A]'
                  : 'text-[#4B5563] hover:bg-[#F7F8FA] hover:text-[#111827]'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#0F172A]' : 'text-[#6B7280]'}`}
                aria-hidden="true"
              />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Subtle Footer */}
      <div className="px-5 py-4 border-t border-[#E4E7EC] text-[12px] text-[#6B7280] space-y-1">
        <div className="font-medium text-[#4B5563]">Local Browser Storage</div>
        <div className="tabular-nums">
          {workspace.invoices.length} invoice{workspace.invoices.length === 1 ? '' : 's'} saved
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#111827] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[240px] lg:fixed lg:inset-y-0 bg-white border-r border-[#E4E7EC] no-print z-20">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-[#0F172A]/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-[260px] max-w-[82vw] bg-white border-r border-[#E4E7EC] shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-[240px] min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-10 h-14 bg-white/95 backdrop-blur-sm border-b border-[#E4E7EC] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 text-[#4B5563] hover:text-[#0F172A] rounded-md"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-[13.5px] font-medium text-[#4B5563] truncate">
              {breadcrumbLabel}
            </div>
          </div>

          {view.name !== 'create' && view.name !== 'edit' && (
            <button
              type="button"
              onClick={() => navigate({ name: 'create' })}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{en.actions.createInvoice}</span>
              <span className="sm:hidden">New</span>
            </button>
          )}
        </header>

        {/* Storage Error Notice */}
        {storageWarning && (
          <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 px-4 py-2.5 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-[13px] text-[#991B1B] no-print">
            {storageWarning}
          </div>
        )}

        {/* Active View */}
        <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {view.name === 'dashboard' && (
            <DashboardView
              invoices={workspace.invoices}
              businessName={workspace.settings.business.name}
              onCreateInvoice={() => navigate({ name: 'create' })}
              onLoadSample={handleLoadSample}
              onViewAll={() => navigate({ name: 'invoices' })}
              onView={(invoiceId) => navigate({ name: 'view', invoiceId })}
              onEdit={(invoiceId) => navigate({ name: 'edit', invoiceId })}
              onDuplicate={handleDuplicateInvoice}
              onTogglePaid={handleTogglePaid}
              onDownloadPdf={handleDownloadPdf}
              onDelete={(invoice) => setConfirmState({ kind: 'delete_invoice', invoice })}
            />
          )}

          {view.name === 'invoices' && (
            <InvoicesView
              invoices={workspace.invoices}
              onCreateInvoice={() => navigate({ name: 'create' })}
              onView={(invoiceId) => navigate({ name: 'view', invoiceId })}
              onEdit={(invoiceId) => navigate({ name: 'edit', invoiceId })}
              onDuplicate={handleDuplicateInvoice}
              onTogglePaid={handleTogglePaid}
              onDownloadPdf={handleDownloadPdf}
              onDelete={(invoice) => setConfirmState({ kind: 'delete_invoice', invoice })}
            />
          )}

          {view.name === 'create' && (
            <InvoiceEditor
              mode="create"
              existingInvoices={workspace.invoices}
              settings={workspace.settings}
              onSave={handleSaveInvoice}
              onCancel={() => navigate({ name: 'dashboard' })}
              onDownloadPdf={handleDownloadPdf}
              onError={(msg) => notify('error', msg)}
              onDirtyChange={setEditorDirty}
            />
          )}

          {view.name === 'edit' && activeInvoice && (
            <InvoiceEditor
              key={activeInvoice.id}
              mode="edit"
              initialInvoice={activeInvoice}
              existingInvoices={workspace.invoices}
              settings={workspace.settings}
              onSave={handleSaveInvoice}
              onCancel={() => navigate({ name: 'view', invoiceId: activeInvoice.id })}
              onDownloadPdf={handleDownloadPdf}
              onError={(msg) => notify('error', msg)}
              onDirtyChange={setEditorDirty}
            />
          )}

          {view.name === 'view' && activeInvoice && (
            <InvoiceDetailView
              invoice={activeInvoice}
              onBack={() => navigate({ name: 'invoices' })}
              onEdit={() => navigate({ name: 'edit', invoiceId: activeInvoice.id })}
              onDuplicate={() => handleDuplicateInvoice(activeInvoice)}
              onTogglePaid={() => handleTogglePaid(activeInvoice)}
              onDownloadPdf={() => handleDownloadPdf(activeInvoice)}
              onDelete={() => setConfirmState({ kind: 'delete_invoice', invoice: activeInvoice })}
            />
          )}

          {(view.name === 'edit' || view.name === 'view') && !activeInvoice && (
            <div className="bg-white border border-[#E4E7EC] rounded-lg px-6 py-16 text-center">
              <h2 className="font-display text-[18px] font-semibold text-[#0F172A]">
                Invoice not found
              </h2>
              <p className="mt-1.5 text-[14px] text-[#4B5563]">
                This invoice may have been deleted or cleared from local storage.
              </p>
              <button
                type="button"
                onClick={() => navigate({ name: 'invoices' })}
                className="mt-5 px-4 py-2 text-[13.5px] font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-md"
              >
                Go to Invoices
              </button>
            </div>
          )}

          {view.name === 'settings' && (
            <SettingsView
              settings={workspace.settings}
              workspace={workspace}
              onSaveSettings={handleSaveSettings}
              onImportWorkspace={handleImportWorkspace}
              onRequestClearData={() => setConfirmState({ kind: 'clear_all' })}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        open={confirmState !== null}
        title={
          confirmState?.kind === 'clear_all'
            ? 'Clear all local data?'
            : confirmState?.kind === 'discard_changes'
              ? 'Discard unsaved changes?'
              : `Delete ${confirmState?.invoice.invoiceNumber ?? 'invoice'}?`
        }
        description={
          confirmState?.kind === 'clear_all'
            ? 'This will permanently remove all saved invoices, business profile details, and preferences from this browser. Export a JSON backup first if you need to keep them.'
            : confirmState?.kind === 'discard_changes'
              ? 'You have unsaved edits on this invoice. Leaving now will discard them.'
              : 'This action cannot be undone. Export a PDF or backup first if you need a copy of this invoice.'
        }
        confirmLabel={
          confirmState?.kind === 'clear_all'
            ? en.actions.clearData
            : confirmState?.kind === 'discard_changes'
              ? 'Discard Changes'
              : en.actions.confirmDelete
        }
        destructive
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmState(null)}
      />

      {/* Transient Toast Notifications */}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
