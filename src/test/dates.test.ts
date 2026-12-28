import { describe, expect, it } from 'vitest';
import {
  addDaysToIsoDate,
  calculateDueDate,
  formatDisplayDate,
  formatInvoiceNumber,
  getDaysOverdue,
  getEffectiveStatus,
  parseLocalIsoDate,
} from '../utils/dates';

describe('date parsing and arithmetic', () => {
  it('parses valid local calendar dates and rejects invalid calendar dates', () => {
    const parsed = parseLocalIsoDate('2026-12-27');
    expect(parsed).not.toBeNull();
    expect(parsed?.getFullYear()).toBe(2026);
    expect(parsed?.getMonth()).toBe(11);
    expect(parsed?.getDate()).toBe(27);

    expect(parseLocalIsoDate('2026-02-31')).toBeNull();
    expect(parseLocalIsoDate('not-a-date')).toBeNull();
  });

  it('adds days across month and year boundaries without UTC shift', () => {
    expect(addDaysToIsoDate('2026-12-20', 15)).toBe('2027-01-04');
    expect(addDaysToIsoDate('2026-02-27', 3)).toBe('2026-03-02');
  });

  it('computes due dates from payment terms and returns null for custom', () => {
    expect(calculateDueDate('2026-12-01', 'due_on_receipt')).toBe('2026-12-01');
    expect(calculateDueDate('2026-12-01', 'net_7')).toBe('2026-12-08');
    expect(calculateDueDate('2026-12-01', 'net_15')).toBe('2026-12-16');
    expect(calculateDueDate('2026-12-01', 'net_30')).toBe('2026-12-31');
    expect(calculateDueDate('2026-12-01', 'net_45')).toBe('2027-01-15');
    expect(calculateDueDate('2026-12-01', 'net_60')).toBe('2027-01-30');
    expect(calculateDueDate('2026-12-01', 'custom')).toBeNull();
  });

  it('formats display dates cleanly and falls back for blank input', () => {
    expect(formatDisplayDate('2026-12-27')).toBe('Dec 27, 2026');
    expect(formatDisplayDate('')).toBe('—');
  });
});

describe('overdue detection', () => {
  it('detects days overdue strictly for pending invoices past due date', () => {
    expect(getDaysOverdue({ status: 'pending', dueDate: '2026-12-20' }, '2026-12-27')).toBe(7);
    expect(getDaysOverdue({ status: 'pending', dueDate: '2026-12-27' }, '2026-12-27')).toBe(0);
    expect(getDaysOverdue({ status: 'pending', dueDate: '2026-12-30' }, '2026-12-27')).toBe(0);
    expect(getDaysOverdue({ status: 'paid', dueDate: '2026-12-01' }, '2026-12-27')).toBe(0);
    expect(getDaysOverdue({ status: 'draft', dueDate: '2026-12-01' }, '2026-12-27')).toBe(0);
  });

  it('derives effective status accurately', () => {
    expect(getEffectiveStatus({ status: 'pending', dueDate: '2026-12-20' }, '2026-12-27')).toBe('overdue');
    expect(getEffectiveStatus({ status: 'pending', dueDate: '2026-12-30' }, '2026-12-27')).toBe('pending');
    expect(getEffectiveStatus({ status: 'paid', dueDate: '2026-12-01' }, '2026-12-27')).toBe('paid');
    expect(getEffectiveStatus({ status: 'draft', dueDate: '2026-12-01' }, '2026-12-27')).toBe('draft');
  });
});

describe('formatInvoiceNumber', () => {
  it('pads sequence numbers and clamps invalid values safely', () => {
    expect(formatInvoiceNumber('INV-', 1, 4)).toBe('INV-0001');
    expect(formatInvoiceNumber('2026/', 42, 5)).toBe('2026/00042');
    expect(formatInvoiceNumber('INV-', 0, 4)).toBe('INV-0001');
    expect(formatInvoiceNumber('INV-', 5, 20)).toBe('INV-00000005');
  });
});
