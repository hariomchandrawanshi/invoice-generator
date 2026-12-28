import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Download,
  ImagePlus,
  Plus,
  Trash2,
} from 'lucide-react';
import { en } from '../i18n/en';
import { extractSavedClients, generateId } from '../services/storage';
import type {
  AppSettings,
  BusinessDetails,
  ClientDetails,
  CurrencyCode,
  DiscountType,
  Invoice,
  LineItem,
  PaymentTermId,
  StoredInvoiceStatus,
} from '../types/invoice';
import {
  calculateDueDate,
  formatInvoiceNumber,
  getTodayIsoDate,
  PAYMENT_TERMS,
} from '../utils/dates';
import { processLogoFile } from '../utils/logo';
import {
  calculateLineTotal,
  CURRENCY_LIST,
  formatCurrency,
  getInvoiceTotal,
} from '../utils/money';
import {
  hasValidationErrors,
  type InvoiceValidationErrors,
  validateInvoice,
} from '../utils/validation';
import { InvoicePreview } from './InvoicePreview';

interface InvoiceEditorProps {
  mode: 'create' | 'edit';
  initialInvoice?: Invoice;
  existingInvoices: Invoice[];
  settings: AppSettings;
  onSave: (invoice: Invoice, options?: { openPreview?: boolean }) => void;
  onCancel: () => void;
  onDownloadPdf: (invoice: Invoice) => void;
  onError: (message: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

function buildInitialDraft(
  mode: 'create' | 'edit',
  initialInvoice: Invoice | undefined,
  settings: AppSettings,
): Invoice {
  if (mode === 'edit' && initialInvoice) {
    return {
      ...initialInvoice,
      business: { ...initialInvoice.business },
      client: { ...initialInvoice.client },
      items: initialInvoice.items.map((item) => ({ ...item })),
    };
  }

  const issueDate = getTodayIsoDate();
  const computedDue = calculateDueDate(issueDate, settings.defaultPaymentTerms) ?? issueDate;
  const nowIso = new Date().toISOString();

  return {
    id: generateId(),
    invoiceNumber: formatInvoiceNumber(
      settings.numbering.prefix,
      settings.numbering.nextNumber,
      settings.numbering.padding,
    ),
    issueDate,
    dueDate: computedDue,
    currency: settings.defaultCurrency,
    paymentTerms: settings.defaultPaymentTerms,
    status: 'pending',
    paidAt: null,
    business: { ...settings.business },
    client: { name: '', company: '', email: '', phone: '', address: '' },
    items: [
      {
        id: generateId(),
        description: '',
        quantity: 1,
        unitPrice: 0,
      },
    ],
    discountType: 'percentage',
    discountValue: 0,
    taxLabel: settings.defaultTaxLabel || 'Tax',
    taxRate: settings.defaultTaxRate,
    paymentInfo: settings.defaultPaymentInfo,
    notes: settings.defaultNotes,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

const inputBase =
  'w-full px-3 py-2 text-[13.5px] bg-white border border-[#D1D5DB] rounded-md text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none transition-colors';

const inputError =
  'border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/15';

const labelBase = 'block text-[12.5px] font-medium text-[#374151] mb-1.5';

export function InvoiceEditor({
  mode,
  initialInvoice,
  existingInvoices,
  settings,
  onSave,
  onCancel,
  onDownloadPdf,
  onError,
  onDirtyChange,
}: InvoiceEditorProps) {
  const [draft, setDraft] = useState<Invoice>(() =>
    buildInitialDraft(mode, initialInvoice, settings),
  );
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() => JSON.stringify(draft));
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isDirty = useMemo(() => JSON.stringify(draft) !== savedSnapshot, [draft, savedSnapshot]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const savedClients = useMemo(
    () => extractSavedClients(existingInvoices),
    [existingInvoices],
  );

  const totals = useMemo(() => getInvoiceTotal(draft), [draft]);

  const errors: InvoiceValidationErrors = useMemo(() => {
    if (!attemptedSubmit) return { itemErrors: {} };
    return validateInvoice(draft, existingInvoices);
  }, [attemptedSubmit, draft, existingInvoices]);

  const updateField = <K extends keyof Invoice>(field: K, value: Invoice[K]) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
  };

  const updateBusiness = <K extends keyof BusinessDetails>(
    field: K,
    value: BusinessDetails[K],
  ) => {
    setDraft((prev) => ({
      ...prev,
      business: { ...prev.business, [field]: value },
    }));
  };

  const updateClient = <K extends keyof ClientDetails>(
    field: K,
    value: ClientDetails[K],
  ) => {
    setDraft((prev) => ({
      ...prev,
      client: { ...prev.client, [field]: value },
    }));
  };

  const handleIssueDateChange = (nextIssueDate: string) => {
    setDraft((prev) => {
      const autoDue = calculateDueDate(nextIssueDate, prev.paymentTerms);
      return {
        ...prev,
        issueDate: nextIssueDate,
        dueDate: autoDue ?? prev.dueDate,
      };
    });
  };

  const handlePaymentTermsChange = (nextTerm: PaymentTermId) => {
    setDraft((prev) => {
      const autoDue = calculateDueDate(prev.issueDate, nextTerm);
      return {
        ...prev,
        paymentTerms: nextTerm,
        dueDate: autoDue ?? prev.dueDate,
      };
    });
  };

  const handleItemChange = (
    id: string,
    patch: Partial<Pick<LineItem, 'description' | 'quantity' | 'unitPrice'>>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const addItem = () => {
    setDraft((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { id: generateId(), description: '', quantity: 1, unitPrice: 0 },
      ],
    }));
  };

  const removeItem = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    setDraft((prev) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= prev.items.length) return prev;
      const items = [...prev.items];
      const [moved] = items.splice(index, 1);
      items.splice(nextIndex, 0, moved);
      return { ...prev, items };
    });
  };

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file) return;
    setLogoUploading(true);
    try {
      const dataUrl = await processLogoFile(file);
      updateBusiness('logoDataUrl', dataUrl);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to upload logo.');
    } finally {
      setLogoUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSelectSavedClient = (idxString: string) => {
    if (idxString === '') return;
    const selected = savedClients[Number(idxString)];
    if (!selected) return;
    setDraft((prev) => ({ ...prev, client: { ...selected } }));
  };

  const handleSubmit = (openPreview = false) => {
    setAttemptedSubmit(true);
    const result = validateInvoice(draft, existingInvoices);
    if (hasValidationErrors(result)) {
      setMobileTab('edit');
      onError('Please fix the highlighted fields before saving.');
      return;
    }

    const nowIso = new Date().toISOString();
    const cleaned: Invoice = {
      ...draft,
      invoiceNumber: draft.invoiceNumber.trim(),
      paidAt:
        draft.status === 'paid'
          ? draft.paidAt ?? nowIso
          : null,
      updatedAt: nowIso,
      createdAt: mode === 'create' ? nowIso : draft.createdAt,
    };

    setSavedSnapshot(JSON.stringify(draft));
    onDirtyChange?.(false);
    onSave(cleaned, { openPreview });
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#4B5563] hover:text-[#0F172A] transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{en.actions.back}</span>
          </button>
          <span className="text-[#CBD5E1]" aria-hidden="true">/</span>
          <h1 className="font-display text-[20px] sm:text-[22px] font-semibold tracking-tight text-[#0F172A] truncate">
            {mode === 'create' ? 'New Invoice' : `Edit ${initialInvoice?.invoiceNumber ?? 'Invoice'}`}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onDownloadPdf(draft)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13.5px] font-medium text-[#374151] bg-white border border-[#D1D5DB] hover:bg-[#F9FAFB] rounded-md transition-colors whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{en.actions.downloadPdf}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSubmit(false)}
            className="inline-flex items-center px-3.5 py-2 text-[13.5px] font-medium text-[#0F172A] bg-white border border-[#0F172A] hover:bg-[#F8FAFC] rounded-md transition-colors whitespace-nowrap"
          >
            {mode === 'create' ? en.actions.saveInvoice : en.actions.saveChanges}
          </button>
          <button
            type="button"
            onClick={() => handleSubmit(true)}
            className="inline-flex items-center px-4 py-2 text-[13.5px] font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-md transition-colors whitespace-nowrap"
          >
            {en.actions.saveAndPreview}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Edit vs Preview Switcher */}
      <div className="xl:hidden flex items-center gap-1 p-1 bg-[#EAECEF] rounded-md w-fit">
        <button
          type="button"
          onClick={() => setMobileTab('edit')}
          className={`px-4 py-1.5 text-[13px] font-medium rounded transition-colors ${
            mobileTab === 'edit' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#4B5563]'
          }`}
        >
          Editor
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={`px-4 py-1.5 text-[13px] font-medium rounded transition-colors ${
            mobileTab === 'preview' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#4B5563]'
          }`}
        >
          Live Preview
        </button>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] gap-6 items-start">
        {/* Editor Column */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit(true);
          }}
          noValidate
          className={`bg-white border border-[#E4E7EC] rounded-lg divide-y divide-[#E4E7EC] ${
            mobileTab === 'preview' ? 'hidden xl:block' : 'block'
          }`}
        >
          {/* Section 1: Invoice Details */}
          <section className="p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-[15px] font-semibold text-[#0F172A]">
              Invoice Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label htmlFor="inv-number" className={labelBase}>
                  {en.invoice.invoiceNumber} *
                </label>
                <input
                  id="inv-number"
                  type="text"
                  value={draft.invoiceNumber}
                  onChange={(e) => updateField('invoiceNumber', e.target.value)}
                  className={`${inputBase} font-mono ${errors.invoiceNumber ? inputError : ''}`}
                  placeholder="INV-0001"
                />
                {errors.invoiceNumber && (
                  <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.invoiceNumber}</p>
                )}
              </div>

              <div>
                <label htmlFor="inv-currency" className={labelBase}>
                  {en.invoice.currency}
                </label>
                <select
                  id="inv-currency"
                  value={draft.currency}
                  onChange={(e) => updateField('currency', e.target.value as CurrencyCode)}
                  className={inputBase}
                >
                  {CURRENCY_LIST.map((cur) => (
                    <option key={cur.code} value={cur.code}>
                      {cur.code} ({cur.symbol}) — {cur.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="inv-status" className={labelBase}>
                  {en.invoice.status}
                </label>
                <select
                  id="inv-status"
                  value={draft.status}
                  onChange={(e) => updateField('status', e.target.value as StoredInvoiceStatus)}
                  className={inputBase}
                >
                  <option value="draft">Draft</option>
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                </select>
              </div>

              <div>
                <label htmlFor="inv-issue-date" className={labelBase}>
                  {en.invoice.issueDate} *
                </label>
                <input
                  id="inv-issue-date"
                  type="date"
                  value={draft.issueDate}
                  onChange={(e) => handleIssueDateChange(e.target.value)}
                  className={`${inputBase} tabular-nums ${errors.issueDate ? inputError : ''}`}
                />
                {errors.issueDate && (
                  <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.issueDate}</p>
                )}
              </div>

              <div>
                <label htmlFor="inv-terms" className={labelBase}>
                  {en.invoice.paymentTerms}
                </label>
                <select
                  id="inv-terms"
                  value={draft.paymentTerms}
                  onChange={(e) => handlePaymentTermsChange(e.target.value as PaymentTermId)}
                  className={inputBase}
                >
                  {PAYMENT_TERMS.map((term) => (
                    <option key={term.id} value={term.id}>
                      {term.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="inv-due-date" className={labelBase}>
                  {en.invoice.dueDate} *
                </label>
                <input
                  id="inv-due-date"
                  type="date"
                  value={draft.dueDate}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      dueDate: e.target.value,
                      paymentTerms: 'custom',
                    }));
                  }}
                  className={`${inputBase} tabular-nums ${errors.dueDate ? inputError : ''}`}
                />
                {errors.dueDate && (
                  <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.dueDate}</p>
                )}
              </div>
            </div>
          </section>

          {/* Section 2: Business Details */}
          <section className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-[15px] font-semibold text-[#0F172A]">
                Business Details
              </h2>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={(e) => handleLogoUpload(e.target.files?.[0])}
                  className="hidden"
                  aria-label="Upload business logo"
                />
                {draft.business.logoDataUrl ? (
                  <div className="flex items-center gap-2.5">
                    <img
                      src={draft.business.logoDataUrl}
                      alt="Business logo"
                      className="h-7 w-auto max-w-[90px] object-contain border border-[#E4E7EC] rounded px-1 bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => updateBusiness('logoDataUrl', null)}
                      className="text-[12.5px] font-medium text-[#B91C1C] hover:underline whitespace-nowrap"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={logoUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap"
                  >
                    <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{logoUploading ? 'Processing...' : en.actions.uploadLogo}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="biz-name" className={labelBase}>
                  Business Name *
                </label>
                <input
                  id="biz-name"
                  type="text"
                  value={draft.business.name}
                  onChange={(e) => updateBusiness('name', e.target.value)}
                  placeholder="Studio or freelancer name"
                  className={`${inputBase} ${errors.businessName ? inputError : ''}`}
                />
                {errors.businessName && (
                  <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.businessName}</p>
                )}
              </div>

              <div>
                <label htmlFor="biz-email" className={labelBase}>
                  Email
                </label>
                <input
                  id="biz-email"
                  type="email"
                  value={draft.business.email}
                  onChange={(e) => updateBusiness('email', e.target.value)}
                  placeholder="billing@yourbusiness.com"
                  className={`${inputBase} ${errors.businessEmail ? inputError : ''}`}
                />
                {errors.businessEmail && (
                  <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.businessEmail}</p>
                )}
              </div>

              <div>
                <label htmlFor="biz-phone" className={labelBase}>
                  Phone
                </label>
                <input
                  id="biz-phone"
                  type="tel"
                  value={draft.business.phone}
                  onChange={(e) => updateBusiness('phone', e.target.value)}
                  placeholder="+1 (555) 000-0000"
                  className={inputBase}
                />
              </div>

              <div>
                <label htmlFor="biz-website" className={labelBase}>
                  Website
                </label>
                <input
                  id="biz-website"
                  type="url"
                  value={draft.business.website}
                  onChange={(e) => updateBusiness('website', e.target.value)}
                  placeholder="https://yourbusiness.com"
                  className={`${inputBase} ${errors.businessWebsite ? inputError : ''}`}
                />
                {errors.businessWebsite && (
                  <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.businessWebsite}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="biz-address" className={labelBase}>
                  Address
                </label>
                <textarea
                  id="biz-address"
                  rows={2}
                  value={draft.business.address}
                  onChange={(e) => updateBusiness('address', e.target.value)}
                  placeholder="Street address, city, state, postal code, country"
                  className={inputBase}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="biz-tax-id" className={labelBase}>
                  Tax Registration (Optional — GSTIN, VAT, EIN)
                </label>
                <input
                  id="biz-tax-id"
                  type="text"
                  value={draft.business.taxId}
                  onChange={(e) => updateBusiness('taxId', e.target.value)}
                  placeholder="e.g., 22AAAAA0000A1Z5"
                  className={`${inputBase} font-mono`}
                />
              </div>
            </div>
          </section>

          {/* Section 3: Client Details */}
          <section className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="font-display text-[15px] font-semibold text-[#0F172A]">
                Client Details
              </h2>
              {savedClients.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    handleSelectSavedClient(e.target.value);
                    e.target.value = '';
                  }}
                  aria-label="Fill from saved client"
                  className="px-2.5 py-1.5 text-[12.5px] bg-[#F9FAFB] border border-[#D1D5DB] rounded-md text-[#374151] focus:border-[#1D4ED8] focus:outline-none"
                >
                  <option value="">Fill from previous client...</option>
                  {savedClients.map((client, idx) => (
                    <option key={`${client.name}-${client.company}-${idx}`} value={String(idx)}>
                      {client.company || client.name}
                      {client.company && client.name ? ` (${client.name})` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cli-name" className={labelBase}>
                  Client Name *
                </label>
                <input
                  id="cli-name"
                  type="text"
                  value={draft.client.name}
                  onChange={(e) => updateClient('name', e.target.value)}
                  placeholder="Contact person"
                  className={`${inputBase} ${errors.clientName ? inputError : ''}`}
                />
                {errors.clientName && (
                  <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.clientName}</p>
                )}
              </div>

              <div>
                <label htmlFor="cli-company" className={labelBase}>
                  Company Name
                </label>
                <input
                  id="cli-company"
                  type="text"
                  value={draft.client.company}
                  onChange={(e) => updateClient('company', e.target.value)}
                  placeholder="Client organization"
                  className={inputBase}
                />
              </div>

              <div>
                <label htmlFor="cli-email" className={labelBase}>
                  Email
                </label>
                <input
                  id="cli-email"
                  type="email"
                  value={draft.client.email}
                  onChange={(e) => updateClient('email', e.target.value)}
                  placeholder="accounts@client.com"
                  className={`${inputBase} ${errors.clientEmail ? inputError : ''}`}
                />
                {errors.clientEmail && (
                  <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.clientEmail}</p>
                )}
              </div>

              <div>
                <label htmlFor="cli-phone" className={labelBase}>
                  Phone
                </label>
                <input
                  id="cli-phone"
                  type="tel"
                  value={draft.client.phone}
                  onChange={(e) => updateClient('phone', e.target.value)}
                  placeholder="+1 (555) 000-0000"
                  className={inputBase}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="cli-address" className={labelBase}>
                  Billing Address
                </label>
                <textarea
                  id="cli-address"
                  rows={2}
                  value={draft.client.address}
                  onChange={(e) => updateClient('address', e.target.value)}
                  placeholder="Street address, city, state, postal code, country"
                  className={inputBase}
                />
              </div>
            </div>
          </section>

          {/* Section 4: Line Items */}
          <section className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-[15px] font-semibold text-[#0F172A]">
                Line Items
              </h2>
              <span className="font-mono text-[12.5px] text-[#6B7280] tabular-nums">
                {draft.items.length} item{draft.items.length === 1 ? '' : 's'}
              </span>
            </div>

            {errors.items && (
              <p className="text-[12.5px] text-[#B91C1C]">{errors.items}</p>
            )}

            <div className="space-y-3">
              {draft.items.map((item, idx) => {
                const itemErr = errors.itemErrors[item.id];
                const lineTotal = calculateLineTotal(item);
                return (
                  <div
                    key={item.id}
                    className="pb-3.5 border-b border-[#F1F3F6] last:border-b-0 last:pb-0 space-y-2.5"
                  >
                    <div className="flex items-start gap-2">
                      <div className="flex-1">
                        <label htmlFor={`item-desc-${item.id}`} className="sr-only">
                          Item description
                        </label>
                        <input
                          id={`item-desc-${item.id}`}
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            handleItemChange(item.id, { description: e.target.value })
                          }
                          placeholder="Service or product description"
                          className={`${inputBase} ${itemErr?.description ? inputError : ''}`}
                        />
                        {itemErr?.description && (
                          <p className="mt-1 text-[12px] text-[#B91C1C]">{itemErr.description}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0 pt-0.5">
                        <button
                          type="button"
                          onClick={() => moveItem(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move item up"
                          className="p-1.5 text-[#6B7280] hover:text-[#111827] disabled:opacity-30 rounded"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItem(idx, 1)}
                          disabled={idx === draft.items.length - 1}
                          aria-label="Move item down"
                          className="p-1.5 text-[#6B7280] hover:text-[#111827] disabled:opacity-30 rounded"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label="Remove line item"
                          className="p-1.5 text-[#6B7280] hover:text-[#B91C1C] rounded"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 items-start">
                      <div>
                        <label htmlFor={`item-qty-${item.id}`} className="block text-[11.5px] text-[#6B7280] mb-1">
                          Quantity
                        </label>
                        <input
                          id={`item-qty-${item.id}`}
                          type="number"
                          min="0"
                          step="any"
                          value={Number.isNaN(item.quantity) ? '' : item.quantity}
                          onChange={(e) => {
                            const val = e.target.value === '' ? 0 : parseFloat(e.target.value);
                            handleItemChange(item.id, { quantity: Number.isFinite(val) ? val : 0 });
                          }}
                          className={`${inputBase} font-mono tabular-nums ${itemErr?.quantity ? inputError : ''}`}
                        />
                        {itemErr?.quantity && (
                          <p className="mt-1 text-[11.5px] text-[#B91C1C]">{itemErr.quantity}</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor={`item-price-${item.id}`} className="block text-[11.5px] text-[#6B7280] mb-1">
                          Unit Price ({draft.currency})
                        </label>
                        <input
                          id={`item-price-${item.id}`}
                          type="number"
                          min="0"
                          step="0.01"
                          value={Number.isNaN(item.unitPrice) ? '' : item.unitPrice}
                          onChange={(e) => {
                            const val = e.target.value === '' ? 0 : parseFloat(e.target.value);
                            handleItemChange(item.id, { unitPrice: Number.isFinite(val) ? val : 0 });
                          }}
                          className={`${inputBase} font-mono tabular-nums ${itemErr?.unitPrice ? inputError : ''}`}
                        />
                        {itemErr?.unitPrice && (
                          <p className="mt-1 text-[11.5px] text-[#B91C1C]">{itemErr.unitPrice}</p>
                        )}
                      </div>

                      <div className="text-right">
                        <div className="text-[11.5px] text-[#6B7280] mb-1">Line Total</div>
                        <div className="py-2 font-mono text-[13.5px] font-medium text-[#111827] tabular-nums whitespace-nowrap">
                          {formatCurrency(lineTotal, draft.currency)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={addItem}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-[#0F172A] bg-[#F3F4F6] hover:bg-[#E5E7EB] rounded-md transition-colors"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{en.actions.addItem}</span>
            </button>
          </section>

          {/* Section 5: Discount, Tax & Totals */}
          <section className="p-5 sm:p-6 space-y-5">
            <h2 className="font-display text-[15px] font-semibold text-[#0F172A]">
              Discounts & Taxes
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="inv-discount-value" className={labelBase}>
                  Discount
                </label>
                <div className="flex items-stretch">
                  <select
                    aria-label="Discount type"
                    value={draft.discountType}
                    onChange={(e) => updateField('discountType', e.target.value as DiscountType)}
                    className="px-2.5 py-2 text-[13px] bg-[#F9FAFB] border border-r-0 border-[#D1D5DB] rounded-l-md text-[#374151] focus:border-[#1D4ED8] focus:outline-none"
                  >
                    <option value="percentage">%</option>
                    <option value="fixed">{draft.currency}</option>
                  </select>
                  <input
                    id="inv-discount-value"
                    type="number"
                    min="0"
                    step="0.01"
                    value={Number.isNaN(draft.discountValue) ? '' : draft.discountValue}
                    onChange={(e) => {
                      const val = e.target.value === '' ? 0 : parseFloat(e.target.value);
                      updateField('discountValue', Number.isFinite(val) ? val : 0);
                    }}
                    className={`${inputBase} rounded-l-none font-mono tabular-nums ${
                      errors.discountValue ? inputError : ''
                    }`}
                  />
                </div>
                {errors.discountValue && (
                  <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.discountValue}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="inv-tax-label" className={labelBase}>
                    Tax Label
                  </label>
                  <input
                    id="inv-tax-label"
                    type="text"
                    value={draft.taxLabel}
                    onChange={(e) => updateField('taxLabel', e.target.value)}
                    placeholder="GST / VAT"
                    className={inputBase}
                  />
                </div>
                <div>
                  <label htmlFor="inv-tax-rate" className={labelBase}>
                    Tax Rate (%)
                  </label>
                  <input
                    id="inv-tax-rate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={Number.isNaN(draft.taxRate) ? '' : draft.taxRate}
                    onChange={(e) => {
                      const val = e.target.value === '' ? 0 : parseFloat(e.target.value);
                      updateField('taxRate', Number.isFinite(val) ? val : 0);
                    }}
                    className={`${inputBase} font-mono tabular-nums ${errors.taxRate ? inputError : ''}`}
                  />
                  {errors.taxRate && (
                    <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.taxRate}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Summary Strip */}
            <dl className="pt-4 border-t border-[#E4E7EC] space-y-2 text-[13.5px]">
              <div className="flex justify-between">
                <dt className="text-[#4B5563]">Subtotal</dt>
                <dd className="font-mono tabular-nums text-[#111827]">
                  {formatCurrency(totals.subtotal, draft.currency)}
                </dd>
              </div>
              {totals.discountAmount > 0 && (
                <div className="flex justify-between">
                  <dt className="text-[#4B5563]">Discount</dt>
                  <dd className="font-mono tabular-nums text-[#15803D]">
                    -{formatCurrency(totals.discountAmount, draft.currency)}
                  </dd>
                </div>
              )}
              {draft.taxRate > 0 && (
                <div className="flex justify-between">
                  <dt className="text-[#4B5563]">
                    {draft.taxLabel || 'Tax'} ({draft.taxRate}%)
                  </dt>
                  <dd className="font-mono tabular-nums text-[#111827]">
                    {formatCurrency(totals.taxAmount, draft.currency)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between pt-2.5 border-t border-[#E4E7EC] font-semibold">
                <dt className="text-[#0F172A]">Grand Total</dt>
                <dd className="font-mono text-[15px] tabular-nums text-[#0F172A]">
                  {formatCurrency(totals.grandTotal, draft.currency)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Section 6: Payment Info & Notes */}
          <section className="p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-[15px] font-semibold text-[#0F172A]">
              Payment & Notes
            </h2>
            <div className="space-y-4">
              <div>
                <label htmlFor="inv-payment-info" className={labelBase}>
                  Payment Instructions (Bank transfer, UPI, IBAN, wire details)
                </label>
                <textarea
                  id="inv-payment-info"
                  rows={3}
                  value={draft.paymentInfo}
                  onChange={(e) => updateField('paymentInfo', e.target.value)}
                  placeholder="Account holder, bank name, routing / SWIFT / IFSC code, UPI ID..."
                  className={inputBase}
                />
              </div>

              <div>
                <label htmlFor="inv-notes" className={labelBase}>
                  Notes & Terms
                </label>
                <textarea
                  id="inv-notes"
                  rows={2}
                  value={draft.notes}
                  onChange={(e) => updateField('notes', e.target.value)}
                  placeholder="Payment terms, thank-you message, late fee policy..."
                  className={inputBase}
                />
              </div>
            </div>
          </section>
        </form>

        {/* Live Preview Column */}
        <div
          className={`xl:sticky xl:top-20 ${
            mobileTab === 'edit' ? 'hidden xl:block' : 'block'
          }`}
        >
          <div className="mb-2.5 flex items-center justify-between text-[12.5px] text-[#6B7280] no-print">
            <span className="font-medium text-[#4B5563]">Live A4 Preview</span>
            <span>Updates automatically</span>
          </div>
          <InvoicePreview invoice={draft} compact />
        </div>
      </div>
    </div>
  );
}
