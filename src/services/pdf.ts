import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import type { Invoice } from '../types/invoice';
import {
  formatDisplayDate,
  getEffectiveStatus,
  getPaymentTermLabel,
} from '../utils/dates';
import { getImageDimensions, isSafeLogoDataUrl } from '../utils/logo';
import {
  calculateLineTotal,
  formatCurrencyForPdf,
  formatQuantity,
  getInvoiceTotal,
} from '../utils/money';

const PAGE_WIDTH = 210; // A4 mm
const PAGE_HEIGHT = 297; // A4 mm
const MARGIN_X = 16;
const MARGIN_TOP = 16;
const MARGIN_BOTTOM = 18;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;

const COLORS = {
  ink: [15, 23, 42] as [number, number, number],
  textPrimary: [17, 24, 39] as [number, number, number],
  textSecondary: [75, 85, 99] as [number, number, number],
  textMuted: [107, 114, 128] as [number, number, number],
  border: [228, 231, 236] as [number, number, number],
  surfaceMuted: [247, 248, 250] as [number, number, number],
  paid: [21, 128, 61] as [number, number, number],
  pending: [180, 83, 9] as [number, number, number],
  overdue: [185, 28, 28] as [number, number, number],
  draft: [75, 85, 99] as [number, number, number],
};

function stripControlChars(input: string): string {
  // Remove invisible ASCII control chars except \n and \r
  return input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}

function sanitizeFilename(input: string): string {
  return input
    .trim()
    .replace(/[^a-zA-Z0-9-_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
}

function drawTextLines(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  align: 'left' | 'right' = 'left',
  allowPageBreak = false,
): number {
  const cleaned = stripControlChars(text).trim();
  if (!cleaned) return y;
  const paragraphs = cleaned.split(/\r?\n/);
  let cursorY = y;
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      cursorY += lineHeight * 0.5;
      continue;
    }
    const lines = doc.splitTextToSize(trimmed, maxWidth) as string[];
    if (!allowPageBreak) {
      doc.text(lines, x, cursorY, { align });
      cursorY += lines.length * lineHeight;
      continue;
    }
    for (const line of lines) {
      if (cursorY + lineHeight > PAGE_HEIGHT - MARGIN_BOTTOM) {
        const currentPage = doc.getCurrentPageInfo().pageNumber;
        if (currentPage < doc.getNumberOfPages()) {
          doc.setPage(currentPage + 1);
        } else {
          doc.addPage();
        }
        cursorY = MARGIN_TOP + 4;
      }
      doc.text(line, x, cursorY, { align });
      cursorY += lineHeight;
    }
  }
  return cursorY;
}

function getStatusColor(status: string): [number, number, number] {
  if (status === 'paid') return COLORS.paid;
  if (status === 'overdue') return COLORS.overdue;
  if (status === 'pending') return COLORS.pending;
  return COLORS.draft;
}

/**
 * Generate and download a crisp, vector, multi-page A4 PDF invoice.
 */
export async function downloadInvoicePdf(invoice: Invoice): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const effectiveStatus = getEffectiveStatus(invoice);
  const totals = getInvoiceTotal(invoice);

  let leftY = MARGIN_TOP;

  // Logo (re-verified for defense-in-depth, preserving aspect ratio)
  if (isSafeLogoDataUrl(invoice.business.logoDataUrl)) {
    try {
      const dims = await getImageDimensions(invoice.business.logoDataUrl);
      const maxW = 40;
      const maxH = 16;
      const ratio = Math.min(maxW / dims.width, maxH / dims.height);
      const drawW = dims.width * ratio;
      const drawH = dims.height * ratio;
      const imgFormat = invoice.business.logoDataUrl.startsWith('data:image/jpeg')
        ? 'JPEG'
        : 'PNG';
      doc.addImage(invoice.business.logoDataUrl, imgFormat, MARGIN_X, leftY, drawW, drawH);
      leftY += drawH + 4;
    } catch {
      // Skip logo cleanly if image fails to embed
    }
  }

  // Business Details (Left Column)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...COLORS.ink);
  const bizName = invoice.business.name.trim() || 'Your Business';
  leftY = drawTextLines(doc, bizName, MARGIN_X, leftY + 4, 96, 5.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.textSecondary);
  leftY += 1.5;

  if (invoice.business.address) {
    leftY = drawTextLines(doc, invoice.business.address, MARGIN_X, leftY, 94, 4.2);
  }
  const contactLines = [
    invoice.business.email,
    invoice.business.phone,
    invoice.business.website,
  ]
    .map((s) => s.trim())
    .filter(Boolean);
  for (const line of contactLines) {
    leftY = drawTextLines(doc, line, MARGIN_X, leftY, 94, 4.2);
  }
  if (invoice.business.taxId.trim()) {
    doc.setTextColor(...COLORS.textMuted);
    leftY = drawTextLines(
      doc,
      `Tax ID: ${invoice.business.taxId.trim()}`,
      MARGIN_X,
      leftY + 0.8,
      94,
      4.2,
    );
  }

  // Invoice Heading & Metadata (Right Column)
  let rightY = MARGIN_TOP + 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(...COLORS.ink);
  doc.text('INVOICE', PAGE_WIDTH - MARGIN_X, rightY, { align: 'right' });

  rightY += 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLORS.textPrimary);
  doc.text(`#${invoice.invoiceNumber || 'DRAFT'}`, PAGE_WIDTH - MARGIN_X, rightY, {
    align: 'right',
  });

  rightY += 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...getStatusColor(effectiveStatus));
  doc.text(effectiveStatus.toUpperCase(), PAGE_WIDTH - MARGIN_X, rightY, {
    align: 'right',
  });

  // Hairline divider
  const dividerY = Math.max(leftY, rightY) + 6;
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.35);
  doc.line(MARGIN_X, dividerY, PAGE_WIDTH - MARGIN_X, dividerY);

  // Bill To (Left) & Key Dates (Right)
  const metaStartY = dividerY + 8;
  let billY = metaStartY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.textMuted);
  doc.text('BILL TO', MARGIN_X, billY);

  billY += 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLORS.textPrimary);
  const clientHeading =
    invoice.client.company.trim() || invoice.client.name.trim() || 'Client';
  billY = drawTextLines(doc, clientHeading, MARGIN_X, billY, 96, 4.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.textSecondary);
  if (invoice.client.company.trim() && invoice.client.name.trim()) {
    billY = drawTextLines(doc, invoice.client.name, MARGIN_X, billY, 96, 4.2);
  }
  if (invoice.client.address.trim()) {
    billY = drawTextLines(doc, invoice.client.address, MARGIN_X, billY, 96, 4.2);
  }
  if (invoice.client.email.trim()) {
    billY = drawTextLines(doc, invoice.client.email, MARGIN_X, billY, 96, 4.2);
  }
  if (invoice.client.phone.trim()) {
    billY = drawTextLines(doc, invoice.client.phone, MARGIN_X, billY, 96, 4.2);
  }

  // Right-aligned metadata grid
  const metaLabelX = PAGE_WIDTH - MARGIN_X - 42;
  const metaValueX = PAGE_WIDTH - MARGIN_X;
  const metaRows: Array<[string, string]> = [
    ['Issue Date', formatDisplayDate(invoice.issueDate)],
    ['Due Date', formatDisplayDate(invoice.dueDate)],
    ['Terms', getPaymentTermLabel(invoice.paymentTerms)],
    ['Currency', invoice.currency],
  ];

  let metaRowY = metaStartY;
  doc.setFontSize(9);
  for (const [label, value] of metaRows) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.textMuted);
    doc.text(label, metaLabelX, metaRowY, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.textPrimary);
    doc.text(value, metaValueX, metaRowY, { align: 'right' });
    metaRowY += 5.2;
  }

  // Line Items Table (Auto-paginated via jspdf-autotable)
  const tableStartY = Math.max(billY, metaRowY) + 8;

  const bodyRows = invoice.items.map((item) => [
    stripControlChars(item.description).trim() || 'Item',
    formatQuantity(item.quantity),
    formatCurrencyForPdf(item.unitPrice, invoice.currency),
    formatCurrencyForPdf(calculateLineTotal(item), invoice.currency),
  ]);

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: MARGIN_X, right: MARGIN_X, top: MARGIN_TOP, bottom: MARGIN_BOTTOM },
    head: [['Description', 'Qty', 'Unit Price', 'Amount']],
    body: bodyRows.length > 0 ? bodyRows : [['No line items', '0', formatCurrencyForPdf(0, invoice.currency), formatCurrencyForPdf(0, invoice.currency)]],
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 9.2,
      textColor: COLORS.textPrimary,
      cellPadding: { top: 3.4, bottom: 3.4, left: 3, right: 3 },
      lineColor: COLORS.border,
      lineWidth: { bottom: 0.2 },
      overflow: 'linebreak',
      valign: 'top',
    },
    headStyles: {
      fillColor: COLORS.surfaceMuted,
      textColor: COLORS.textSecondary,
      fontStyle: 'bold',
      fontSize: 8.2,
      cellPadding: { top: 3.2, bottom: 3.2, left: 3, right: 3 },
      lineColor: COLORS.border,
      lineWidth: { top: 0.3, bottom: 0.35 },
    },
    columnStyles: {
      0: { cellWidth: 'auto', halign: 'left' },
      1: { cellWidth: 20, halign: 'right' },
      2: { cellWidth: 34, halign: 'right' },
      3: { cellWidth: 36, halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index >= 1) {
        data.cell.styles.halign = 'right';
      }
    },
  });

  // Position cursor cleanly after autoTable
  const tableEndY =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
    tableStartY + 20;

  let cursorY = tableEndY + 8;

  // Totals Block — ensure it never clips across a page boundary
  const estimatedTotalsHeight = 38;
  if (cursorY + estimatedTotalsHeight > PAGE_HEIGHT - MARGIN_BOTTOM) {
    doc.addPage();
    cursorY = MARGIN_TOP + 2;
  }

  const totalsLabelX = PAGE_WIDTH - MARGIN_X - 42;
  const totalsValueX = PAGE_WIDTH - MARGIN_X;

  const drawTotalRow = (label: string, value: string, bold = false, highlight = false) => {
    if (highlight) {
      doc.setFillColor(...COLORS.surfaceMuted);
      doc.rect(PAGE_WIDTH - MARGIN_X - 78, cursorY - 5, 78, 9.5, 'F');
      doc.setDrawColor(...COLORS.ink);
      doc.setLineWidth(0.45);
      doc.line(PAGE_WIDTH - MARGIN_X - 78, cursorY - 5, PAGE_WIDTH - MARGIN_X, cursorY - 5);
    }

    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(highlight ? 10.5 : 9.2);
    doc.setTextColor(...(highlight ? COLORS.ink : COLORS.textSecondary));
    doc.text(label, totalsLabelX, cursorY, { align: 'right' });

    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setTextColor(...(highlight ? COLORS.ink : COLORS.textPrimary));
    doc.text(value, totalsValueX - (highlight ? 2 : 0), cursorY, { align: 'right' });
    cursorY += highlight ? 8 : 5.6;
  };

  drawTotalRow('Subtotal', formatCurrencyForPdf(totals.subtotal, invoice.currency));

  if (totals.discountAmount > 0) {
    const discountLabel =
      invoice.discountType === 'percentage'
        ? `Discount (${invoice.discountValue}%)`
        : 'Discount';
    drawTotalRow(
      discountLabel,
      `-${formatCurrencyForPdf(totals.discountAmount, invoice.currency)}`,
    );
  }

  if (invoice.taxRate > 0) {
    const taxTitle = `${invoice.taxLabel.trim() || 'Tax'} (${invoice.taxRate}%)`;
    drawTotalRow(taxTitle, formatCurrencyForPdf(totals.taxAmount, invoice.currency));
  }

  cursorY += 2.5;
  drawTotalRow(
    effectiveStatus === 'paid' ? 'Total Paid' : 'Total Due',
    formatCurrencyForPdf(totals.grandTotal, invoice.currency),
    true,
    true,
  );

  // Payment Information & Notes
  const hasPaymentInfo = invoice.paymentInfo.trim().length > 0;
  const hasNotes = invoice.notes.trim().length > 0;

  if (hasPaymentInfo || hasNotes) {
    cursorY += 6;
    const estLines =
      (invoice.paymentInfo.split(/\r?\n/).length + invoice.notes.split(/\r?\n/).length) * 4.5 + 16;

    if (cursorY + Math.min(estLines, 48) > PAGE_HEIGHT - MARGIN_BOTTOM) {
      doc.addPage();
      cursorY = MARGIN_TOP + 2;
    }

    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.3);
    doc.line(MARGIN_X, cursorY, PAGE_WIDTH - MARGIN_X, cursorY);
    cursorY += 6.5;

    const colGap = 10;
    const halfWidth = (CONTENT_WIDTH - colGap) / 2;

    if (hasPaymentInfo && hasNotes) {
      const startSectionY = cursorY;
      const startSectionPage = doc.getNumberOfPages();

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...COLORS.textMuted);
      doc.text('PAYMENT INFORMATION', MARGIN_X, startSectionY);
      doc.text('NOTES & TERMS', MARGIN_X + halfWidth + colGap, startSectionY);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.7);
      doc.setTextColor(...COLORS.textSecondary);
      drawTextLines(
        doc,
        invoice.paymentInfo,
        MARGIN_X,
        startSectionY + 4.8,
        halfWidth,
        4.1,
        'left',
        true,
      );

      // Rewind to the starting page so both columns align cleanly from top
      doc.setPage(startSectionPage);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.7);
      doc.setTextColor(...COLORS.textSecondary);
      drawTextLines(
        doc,
        invoice.notes,
        MARGIN_X + halfWidth + colGap,
        startSectionY + 4.8,
        halfWidth,
        4.1,
        'left',
        true,
      );
    } else if (hasPaymentInfo) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...COLORS.textMuted);
      doc.text('PAYMENT INFORMATION', MARGIN_X, cursorY);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.7);
      doc.setTextColor(...COLORS.textSecondary);
      drawTextLines(doc, invoice.paymentInfo, MARGIN_X, cursorY + 4.8, CONTENT_WIDTH, 4.1, 'left', true);
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...COLORS.textMuted);
      doc.text('NOTES & TERMS', MARGIN_X, cursorY);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.7);
      doc.setTextColor(...COLORS.textSecondary);
      drawTextLines(doc, invoice.notes, MARGIN_X, cursorY + 4.8, CONTENT_WIDTH, 4.1, 'left', true);
    }
  }

  // Page footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.textMuted);

    const footerY = PAGE_HEIGHT - 9;
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.2);
    doc.line(MARGIN_X, footerY - 3.5, PAGE_WIDTH - MARGIN_X, footerY - 3.5);

    doc.text(
      `Invoice #${invoice.invoiceNumber || 'DRAFT'} · ${bizName}`,
      MARGIN_X,
      footerY,
    );
    doc.text(`Page ${p} of ${totalPages}`, PAGE_WIDTH - MARGIN_X, footerY, {
      align: 'right',
    });
  }

  const filePart = sanitizeFilename(invoice.invoiceNumber) || 'invoice';
  const clientPart = sanitizeFilename(invoice.client.company || invoice.client.name || '');
  const filename = clientPart ? `${filePart}_${clientPart}.pdf` : `${filePart}.pdf`;

  doc.save(filename);
}
