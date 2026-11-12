import { bookingErrorKind, groupByDay, saDayKey, saMonthKey, usedFreeSession } from '../logic';

describe('trainer booking logic', () => {
  it('maps database errors', () => {
    expect(bookingErrorKind('monthly_limit')).toBe('monthlyLimit');
    expect(bookingErrorKind('ERROR: slot_full')).toBe('full');
    expect(bookingErrorKind('weird')).toBe('error');
    expect(bookingErrorKind(undefined)).toBe('error');
  });

  it('uses South African time for month and day', () => {
    // 23:30 UTC on 31 Oct is 01:30 on 1 Nov in SA.
    expect(saMonthKey('2026-10-31T23:30:00Z')).toBe('2026-11');
    expect(saDayKey('2026-10-31T23:30:00Z')).toBe('2026-11-01');
  });

  it('allows one free session per month', () => {
    expect(usedFreeSession('2026-11-20T08:00:00Z', ['2026-11-02T08:00:00Z'])).toBe(true);
    expect(usedFreeSession('2026-12-01T08:00:00Z', ['2026-11-02T08:00:00Z'])).toBe(false);
  });

  it('groups slots by day', () => {
    const g = groupByDay([{ starts_at: '2026-11-14T05:00:00Z' }, { starts_at: '2026-11-14T15:00:00Z' }, { starts_at: '2026-11-15T05:00:00Z' }]);
    expect(g.map((d) => [d.day, d.slots.length])).toEqual([
      ['2026-11-14', 2],
      ['2026-11-15', 1],
    ]);
  });
});
