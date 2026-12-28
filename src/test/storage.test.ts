import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearWorkspace,
  createDefaultWorkspace,
  extractSavedClients,
  loadWorkspace,
  parseBackupJson,
  saveWorkspace,
} from '../services/storage';
import { escapeCsvCell } from '../utils/exportCsv';
import {
  isSafeLogoDataUrl,
  isSafeSvgContent,
  verifyImageSignature,
} from '../utils/logo';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe('isSafeLogoDataUrl', () => {
  it('allows bounded base64 raster data URLs and blocks unsafe schemes or raw SVG', () => {
    expect(isSafeLogoDataUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isSafeLogoDataUrl('data:image/jpeg;base64,/9j/4AAQ')).toBe(true);
    expect(isSafeLogoDataUrl('data:image/webp;base64,UklGR')).toBe(true);

    expect(isSafeLogoDataUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeLogoDataUrl('https://example.com/logo.png')).toBe(false);
    expect(isSafeLogoDataUrl('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=')).toBe(false);
    expect(isSafeLogoDataUrl('')).toBe(false);
    expect(isSafeLogoDataUrl(`data:image/png;base64,${'A'.repeat(600 * 1024)}`)).toBe(false);
  });
});

describe('verifyImageSignature', () => {
  it('accepts valid PNG, JPEG, and WebP magic bytes and rejects spoofed headers', () => {
    expect(
      verifyImageSignature(
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        'image/png',
      ),
    ).toBe(true);
    expect(verifyImageSignature(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg')).toBe(true);
    expect(
      verifyImageSignature(
        new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]),
        'image/webp',
      ),
    ).toBe(true);

    // Executable/text bytes masquerading as PNG
    expect(verifyImageSignature(new Uint8Array([0x3c, 0x73, 0x63, 0x72, 0x69, 0x70, 0x74, 0x3e]), 'image/png')).toBe(false);
    expect(verifyImageSignature(new Uint8Array([0x4d, 0x5a, 0x90, 0x00]), 'image/jpeg')).toBe(false);
  });
});

describe('isSafeSvgContent', () => {
  it('accepts simple static SVGs and blocks scripts, event handlers, foreignObject, and external hrefs', () => {
    expect(isSafeSvgContent('<svg xmlns="http://www.w3.org/2000/svg"><circle cx="10" cy="10" r="8"/></svg>')).toBe(true);
    expect(isSafeSvgContent('<svg><script>alert(1)</script></svg>')).toBe(false);
    expect(isSafeSvgContent('<svg onload="alert(1)"></svg>')).toBe(false);
    expect(isSafeSvgContent('<svg><foreignObject></foreignObject></svg>')).toBe(false);
    expect(isSafeSvgContent('<svg><a href="javascript:alert(1)"></a></svg>')).toBe(false);
    expect(isSafeSvgContent('<svg><image href="https://evil.example/a.png"/></svg>')).toBe(false);
    expect(isSafeSvgContent('not an svg')).toBe(false);
  });
});

describe('escapeCsvCell', () => {
  it('neutralizes direct and whitespace-prefixed spreadsheet formulas and escapes quotes/commas', () => {
    expect(escapeCsvCell('=HYPERLINK("https://evil.example","click")')).toBe(
      `"'=HYPERLINK(""https://evil.example"",""click"")"`,
    );
    expect(escapeCsvCell('  =SUM(1,1)')).toBe(`"'  =SUM(1,1)"`);
    expect(escapeCsvCell('+1234')).toBe("'+1234");
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");
    expect(escapeCsvCell('Alder, Co.')).toBe('"Alder, Co."');
    expect(escapeCsvCell(125.5)).toBe('125.5');
  });
});

describe('localStorage workspace persistence', () => {
  const memoryStorage = createMemoryStorage();

  beforeEach(() => {
    memoryStorage.clear();
    vi.stubGlobal('window', { localStorage: memoryStorage });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns default empty workspace when nothing is saved', () => {
    const loaded = loadWorkspace();
    expect(loaded.error).toBeNull();
    expect(loaded.workspace.invoices).toEqual([]);
    expect(loaded.workspace.settings.defaultCurrency).toBe('USD');
  });

  it('round-trips saved invoices and settings cleanly', () => {
    const ws = createDefaultWorkspace();
    ws.settings.business.name = 'Acme Freelance';
    ws.settings.defaultCurrency = 'INR';
    ws.invoices.push({
      id: 'inv-1',
      invoiceNumber: 'INV-0001',
      issueDate: '2026-12-01',
      dueDate: '2026-12-16',
      currency: 'INR',
      paymentTerms: 'net_15',
      status: 'pending',
      paidAt: null,
      business: {
        name: 'Acme Freelance',
        logoDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
        email: 'hi@example.com',
        phone: '',
        website: '',
        address: '',
        taxId: '',
      },
      client: {
        name: 'Jordan Lee',
        company: 'North Co',
        email: 'billing@north-example.com',
        phone: '',
        address: '',
      },
      items: [{ id: 'it-1', description: 'API Work', quantity: 5, unitPrice: 2000 }],
      discountType: 'percentage',
      discountValue: 0,
      taxLabel: 'GST',
      taxRate: 18,
      paymentInfo: '',
      notes: '',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    });

    const saveResult = saveWorkspace(ws);
    expect(saveResult).toEqual({ ok: true, error: null });

    const reloaded = loadWorkspace();
    expect(reloaded.error).toBeNull();
    expect(reloaded.workspace.settings.business.name).toBe('Acme Freelance');
    expect(reloaded.workspace.invoices).toHaveLength(1);
    expect(reloaded.workspace.invoices[0]?.business.logoDataUrl).toBe('data:image/png;base64,iVBORw0KGgo=');

    clearWorkspace();
    expect(loadWorkspace().workspace.invoices).toEqual([]);
  });

  it('recovers gracefully from corrupted JSON in localStorage', () => {
    memoryStorage.setItem('invoice-generator.workspace.v1', '{invalid-json');
    const loaded = loadWorkspace();
    expect(loaded.error).toBeTruthy();
    expect(loaded.workspace.invoices).toEqual([]);
  });

  it('reports QuotaExceededError cleanly without throwing', () => {
    const quotaError = new DOMException('Quota exceeded', 'QuotaExceededError');
    vi.stubGlobal('window', {
      localStorage: {
        ...memoryStorage,
        setItem: () => {
          throw quotaError;
        },
      },
    });
    const result = saveWorkspace(createDefaultWorkspace());
    expect(result.ok).toBe(false);
    expect(result.error).toContain('full');
  });
});

describe('parseBackupJson', () => {
  it('sanitizes unsafe logo URLs and deduplicates colliding invoice IDs', () => {
    const raw = JSON.stringify({
      schemaVersion: 1,
      settings: {
        defaultCurrency: 'EUR',
        business: {
          name: 'Studio',
          logoDataUrl: 'data:image/svg+xml;base64,PHN2Zz48c2NyaXB0Lz48L3N2Zz4=',
        },
      },
      invoices: [
        {
          id: 'dup-id',
          invoiceNumber: 'INV-0001',
          business: { name: 'Studio', logoDataUrl: 'javascript:alert(1)' },
          client: { name: 'Alex', company: 'Example LLC' },
          items: [{ id: '1', description: 'Work', quantity: 1, unitPrice: 100 }],
        },
        {
          id: 'dup-id',
          invoiceNumber: 'INV-0002',
          business: { name: 'Studio', logoDataUrl: 'https://evil.example/pixel.png' },
          client: { name: 'Alex', company: 'Example LLC' },
          items: [{ id: '2', description: 'More work', quantity: 1, unitPrice: 200 }],
        },
      ],
    });

    const parsed = parseBackupJson(raw);
    expect(parsed.settings.defaultCurrency).toBe('EUR');
    expect(parsed.settings.business.logoDataUrl).toBeNull();
    expect(parsed.invoices).toHaveLength(2);
    expect(parsed.invoices[0]?.business.logoDataUrl).toBeNull();
    expect(parsed.invoices[1]?.business.logoDataUrl).toBeNull();
    expect(parsed.invoices[0]?.id).not.toBe(parsed.invoices[1]?.id);
    expect(extractSavedClients(parsed.invoices)).toHaveLength(1);
  });

  it('rejects malformed or missing-invoices backups', () => {
    expect(() => parseBackupJson('not json')).toThrow('not valid JSON');
    expect(() => parseBackupJson('{"settings":{}}')).toThrow('missing the invoices list');
  });

  it('clamps negative item values, drops invalid dates, and strips unsafe website schemes', () => {
    const raw = JSON.stringify({
      schemaVersion: 1,
      settings: { business: { website: 'javascript:alert(1)' } },
      invoices: [
        {
          id: 'inv-x',
          invoiceNumber: 'INV-9001',
          issueDate: '<script>bad</script>',
          dueDate: '2026-02-31',
          business: { website: 'data:text/html,foo.bar' },
          items: [{ id: 'i1', description: 'Test', quantity: -5, unitPrice: -100 }],
          discountType: 'percentage',
          discountValue: 999,
          taxRate: -15,
        },
      ],
    });
    const parsed = parseBackupJson(raw);
    expect(parsed.settings.business.website).toBe('');
    expect(parsed.invoices[0]?.business.website).toBe('');
    expect(parsed.invoices[0]?.issueDate).toBe('');
    expect(parsed.invoices[0]?.dueDate).toBe('');
    expect(parsed.invoices[0]?.items[0]?.quantity).toBe(0);
    expect(parsed.invoices[0]?.items[0]?.unitPrice).toBe(0);
    expect(parsed.invoices[0]?.discountValue).toBe(100);
    expect(parsed.invoices[0]?.taxRate).toBe(0);
  });
});
