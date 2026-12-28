import { useRef, useState } from 'react';
import { Download, ImagePlus, Trash2, Upload } from 'lucide-react';
import { en } from '../i18n/en';
import {
  createDefaultSettings,
  downloadWorkspaceBackup,
  parseBackupJson,
} from '../services/storage';
import type {
  AppSettings,
  CurrencyCode,
  PaymentTermId,
  PersistedWorkspace,
} from '../types/invoice';
import { formatInvoiceNumber, PAYMENT_TERMS } from '../utils/dates';
import { processLogoFile } from '../utils/logo';
import { CURRENCY_LIST } from '../utils/money';
import { isValidEmail, isValidUrl } from '../utils/validation';

interface SettingsViewProps {
  settings: AppSettings;
  workspace: PersistedWorkspace;
  onSaveSettings: (settings: AppSettings) => void;
  onImportWorkspace: (workspace: PersistedWorkspace) => void;
  onRequestClearData: () => void;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

const inputBase =
  'w-full px-3 py-2 text-[13.5px] bg-white border border-[#D1D5DB] rounded-md text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none transition-colors';

const labelBase = 'block text-[12.5px] font-medium text-[#374151] mb-1.5';

export function SettingsView({
  settings,
  workspace,
  onSaveSettings,
  onImportWorkspace,
  onRequestClearData,
  onNotify,
}: SettingsViewProps) {
  const [form, setForm] = useState<AppSettings>(() => ({
    ...settings,
    business: { ...settings.business },
    numbering: { ...settings.numbering },
  }));
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const nextPreview = formatInvoiceNumber(
    form.numbering.prefix,
    form.numbering.nextNumber,
    form.numbering.padding,
  );

  const handleLogoChange = async (file: File | undefined) => {
    if (!file) return;
    setUploadingLogo(true);
    try {
      const dataUrl = await processLogoFile(file);
      setForm((prev) => ({
        ...prev,
        business: { ...prev.business, logoDataUrl: dataUrl },
      }));
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseBackupJson(text);
      onImportWorkspace(imported);
      setForm({
        ...imported.settings,
        business: { ...imported.settings.business },
        numbering: { ...imported.settings.numbering },
      });
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to import backup file.');
    } finally {
      if (backupInputRef.current) backupInputRef.current.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(form.business.email)) {
      onNotify('error', 'Enter a valid business email address before saving.');
      return;
    }
    if (!isValidUrl(form.business.website)) {
      onNotify('error', 'Enter a valid business website URL before saving.');
      return;
    }
    onSaveSettings({
      ...form,
      numbering: {
        prefix: form.numbering.prefix,
        nextNumber: Math.max(1, Math.floor(form.numbering.nextNumber || 1)),
        padding: Math.max(1, Math.min(8, Math.floor(form.numbering.padding || 4))),
      },
      defaultTaxRate: Math.max(0, Math.min(100, Number(form.defaultTaxRate) || 0)),
    });
  };

  const handleResetDefaults = () => {
    const defaults = createDefaultSettings();
    setForm((prev) => ({
      ...defaults,
      business: { ...prev.business },
    }));
    onNotify('success', 'Invoicing preferences reset to defaults. Click Save Settings to apply.');
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-[26px] font-semibold tracking-tight text-[#0F172A]">
          {en.settings.title}
        </h1>
        <p className="mt-1 text-[14px] text-[#4B5563]">
          {en.settings.subtitle}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E4E7EC] rounded-lg divide-y divide-[#E4E7EC]"
      >
        {/* Business Profile */}
        <section className="p-6 space-y-5">
          <div>
            <h2 className="font-display text-[16px] font-semibold text-[#0F172A]">
              {en.settings.businessProfile}
            </h2>
            <p className="mt-0.5 text-[13px] text-[#6B7280]">
              Pre-filled automatically when creating new invoices.
            </p>
          </div>

          {/* Logo Management */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="h-16 w-32 rounded-md border border-dashed border-[#CBD5E1] bg-[#F9FAFB] flex items-center justify-center overflow-hidden p-2">
              {form.business.logoDataUrl ? (
                <img
                  src={form.business.logoDataUrl}
                  alt="Saved business logo"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <span className="text-[12px] text-[#6B7280]">No logo</span>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={(e) => handleLogoChange(e.target.files?.[0])}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingLogo}
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-[#374151] bg-white border border-[#D1D5DB] hover:bg-[#F9FAFB] rounded-md transition-colors"
              >
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                <span>{uploadingLogo ? 'Processing...' : en.actions.uploadLogo}</span>
              </button>
              {form.business.logoDataUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      business: { ...prev.business, logoDataUrl: null },
                    }))
                  }
                  className="px-3 py-2 text-[13px] font-medium text-[#B91C1C] hover:bg-[#FEF2F2] rounded-md transition-colors"
                >
                  {en.actions.removeLogo}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-biz-name" className={labelBase}>
                Business Name
              </label>
              <input
                id="set-biz-name"
                type="text"
                value={form.business.name}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    business: { ...prev.business, name: e.target.value },
                  }))
                }
                placeholder="Your studio or company name"
                className={inputBase}
              />
            </div>

            <div>
              <label htmlFor="set-biz-email" className={labelBase}>
                Email
              </label>
              <input
                id="set-biz-email"
                type="email"
                value={form.business.email}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    business: { ...prev.business, email: e.target.value },
                  }))
                }
                placeholder="billing@yourbusiness.com"
                className={inputBase}
              />
            </div>

            <div>
              <label htmlFor="set-biz-phone" className={labelBase}>
                Phone
              </label>
              <input
                id="set-biz-phone"
                type="tel"
                value={form.business.phone}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    business: { ...prev.business, phone: e.target.value },
                  }))
                }
                className={inputBase}
              />
            </div>

            <div>
              <label htmlFor="set-biz-web" className={labelBase}>
                Website
              </label>
              <input
                id="set-biz-web"
                type="url"
                value={form.business.website}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    business: { ...prev.business, website: e.target.value },
                  }))
                }
                placeholder="https://yourbusiness.com"
                className={inputBase}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="set-biz-address" className={labelBase}>
                Address
              </label>
              <textarea
                id="set-biz-address"
                rows={2}
                value={form.business.address}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    business: { ...prev.business, address: e.target.value },
                  }))
                }
                className={inputBase}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="set-biz-tax" className={labelBase}>
                Tax Registration ID (Optional)
              </label>
              <input
                id="set-biz-tax"
                type="text"
                value={form.business.taxId}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    business: { ...prev.business, taxId: e.target.value },
                  }))
                }
                className={`${inputBase} font-mono`}
                placeholder="GSTIN, VAT number, or EIN"
              />
            </div>
          </div>
        </section>

        {/* Invoicing Preferences */}
        <section className="p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-[16px] font-semibold text-[#0F172A]">
                {en.settings.invoicingPrefs}
              </h2>
              <p className="mt-0.5 text-[13px] text-[#6B7280]">
                Control default currency, invoice numbering, payment terms, and notes.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="text-[12.5px] font-medium text-[#4B5563] hover:text-[#0F172A] whitespace-nowrap"
            >
              {en.actions.resetDefaults}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-currency" className={labelBase}>
                Default Currency
              </label>
              <select
                id="set-currency"
                value={form.defaultCurrency}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    defaultCurrency: e.target.value as CurrencyCode,
                  }))
                }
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
              <label htmlFor="set-terms" className={labelBase}>
                Default Payment Terms
              </label>
              <select
                id="set-terms"
                value={form.defaultPaymentTerms}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    defaultPaymentTerms: e.target.value as PaymentTermId,
                  }))
                }
                className={inputBase}
              >
                {PAYMENT_TERMS.filter((t) => t.id !== 'custom').map((term) => (
                  <option key={term.id} value={term.id}>
                    {term.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="set-tax-label" className={labelBase}>
                Default Tax Label
              </label>
              <input
                id="set-tax-label"
                type="text"
                value={form.defaultTaxLabel}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, defaultTaxLabel: e.target.value }))
                }
                placeholder="Tax, GST, VAT..."
                className={inputBase}
              />
            </div>

            <div>
              <label htmlFor="set-tax-rate" className={labelBase}>
                Default Tax Rate (%)
              </label>
              <input
                id="set-tax-rate"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.defaultTaxRate}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    defaultTaxRate: parseFloat(e.target.value) || 0,
                  }))
                }
                className={`${inputBase} font-mono tabular-nums`}
              />
            </div>
          </div>

          {/* Invoice Numbering */}
          <div className="pt-4 border-t border-[#F1F3F6] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[13px] font-medium text-[#374151]">
                Invoice Numbering Format
              </div>
              <div className="text-[12.5px] text-[#6B7280]">
                Next invoice:{' '}
                <span className="font-mono font-medium text-[#0F172A]">{nextPreview}</span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="set-prefix" className="block text-[11.5px] text-[#6B7280] mb-1">
                  Prefix
                </label>
                <input
                  id="set-prefix"
                  type="text"
                  value={form.numbering.prefix}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      numbering: { ...prev.numbering, prefix: e.target.value },
                    }))
                  }
                  placeholder="INV-"
                  className={`${inputBase} font-mono`}
                />
              </div>
              <div>
                <label htmlFor="set-next" className="block text-[11.5px] text-[#6B7280] mb-1">
                  Next Number
                </label>
                <input
                  id="set-next"
                  type="number"
                  min="1"
                  step="1"
                  value={form.numbering.nextNumber}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      numbering: {
                        ...prev.numbering,
                        nextNumber: Math.max(1, parseInt(e.target.value, 10) || 1),
                      },
                    }))
                  }
                  className={`${inputBase} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="set-pad" className="block text-[11.5px] text-[#6B7280] mb-1">
                  Digits
                </label>
                <input
                  id="set-pad"
                  type="number"
                  min="1"
                  max="8"
                  step="1"
                  value={form.numbering.padding}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      numbering: {
                        ...prev.numbering,
                        padding: Math.max(1, Math.min(8, parseInt(e.target.value, 10) || 4)),
                      },
                    }))
                  }
                  className={`${inputBase} font-mono tabular-nums`}
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="set-payment-info" className={labelBase}>
              Default Payment Instructions
            </label>
            <textarea
              id="set-payment-info"
              rows={3}
              value={form.defaultPaymentInfo}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, defaultPaymentInfo: e.target.value }))
              }
              placeholder="Bank name, account number, SWIFT / IFSC, UPI ID..."
              className={inputBase}
            />
          </div>

          <div>
            <label htmlFor="set-notes" className={labelBase}>
              Default Notes & Terms
            </label>
            <textarea
              id="set-notes"
              rows={2}
              value={form.defaultNotes}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, defaultNotes: e.target.value }))
              }
              className={inputBase}
            />
          </div>
        </section>

        {/* Save Bar */}
        <div className="px-6 py-4 bg-[#F9FAFB] flex items-center justify-end gap-3 rounded-b-lg">
          <button
            type="submit"
            className="px-4 py-2 text-[13.5px] font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-md transition-colors"
          >
            Save Settings
          </button>
        </div>
      </form>

      {/* Data Management & Privacy */}
      <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
        <div className="space-y-3">
          <h2 className="font-display text-[16px] font-semibold text-[#0F172A]">
            {en.settings.dataManagement}
          </h2>

          <div className="space-y-2 text-[13.5px] leading-relaxed text-[#4B5563]">
            <p>
              <strong>Local-only storage (unencrypted):</strong> Your invoices, client details,
              logos, and settings are saved directly in this browser&apos;s{' '}
              <code className="font-mono text-[12.5px] text-[#0F172A]">localStorage</code> in
              unencrypted form. Invoice contents are never uploaded to an external server or API.
            </p>
            <p className="text-[13px] text-[#6B7280]">
              External network note: the page loads web fonts from Google Fonts, which receives
              standard browser request metadata (such as IP address) but never any invoice data.
            </p>
          </div>

          <div className="px-3.5 py-3 bg-[#FFFBEB] border border-[#FDE68A] rounded-md text-[13px] leading-relaxed text-[#92400E] space-y-1">
            <p className="font-medium">Important privacy &amp; backup guidance</p>
            <p>
              Do not store sensitive financial records on a shared or public device without using{' '}
              <strong>Clear All Data</strong> afterward. Clearing browser history or site data
              permanently deletes local invoices unless you have a saved backup.
            </p>
          </div>

          <div className="pt-1 text-[13px] leading-relaxed text-[#4B5563] space-y-1">
            <p className="font-medium text-[#111827]">How to back up and recover your data</p>
            <ol className="list-decimal list-inside space-y-0.5">
              <li>
                Select <strong>Export Backup (JSON)</strong> to save a copy of all invoices and
                settings to your computer or encrypted cloud drive.
              </li>
              <li>
                To recover on another browser or device, open <strong>Settings</strong> and select{' '}
                <strong>Import Backup (JSON)</strong>. Imported files are validated before loading.
              </li>
            </ol>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              downloadWorkspaceBackup(workspace);
              onNotify('success', 'Backup exported as JSON.');
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-[13.5px] font-medium text-[#374151] bg-white border border-[#D1D5DB] hover:bg-[#F9FAFB] rounded-md transition-colors"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{en.actions.exportBackup}</span>
          </button>

          <input
            ref={backupInputRef}
            type="file"
            accept="application/json"
            onChange={(e) => handleImportFile(e.target.files?.[0])}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-[13.5px] font-medium text-[#374151] bg-white border border-[#D1D5DB] hover:bg-[#F9FAFB] rounded-md transition-colors"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{en.actions.importBackup}</span>
          </button>

          <button
            type="button"
            onClick={onRequestClearData}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-[13.5px] font-medium text-[#B91C1C] bg-white border border-[#FECACA] hover:bg-[#FEF2F2] rounded-md transition-colors sm:ml-auto"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>{en.actions.clearData}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
