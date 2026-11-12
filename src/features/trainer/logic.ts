/** Pure helpers for trainer bookings (the database enforces the same rules). */

export type BookingErrorKind = 'monthlyLimit' | 'full' | 'past' | 'alreadyBooked' | 'cannotCancel' | 'offline' | 'error';

const CODES: Record<string, BookingErrorKind> = {
  monthly_limit: 'monthlyLimit',
  slot_full: 'full',
  slot_past: 'past',
  already_booked: 'alreadyBooked',
  cannot_cancel: 'cannotCancel',
};

/** Maps a Postgres exception message from book_slot / cancel_booking to a UI error. */
export function bookingErrorKind(message: string | undefined): BookingErrorKind {
  if (!message) return 'error';
  for (const [code, kind] of Object.entries(CODES)) if (message.includes(code)) return kind;
  return 'error';
}

/** Calendar month key in South African time, e.g. "2026-11". */
export function saMonthKey(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 2 * 3600_000); // SAST is UTC+2, no DST
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** SA calendar day key, e.g. "2026-11-14". */
export function saDayKey(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 2 * 3600_000);
  return d.toISOString().slice(0, 10);
}

/** True when the user already has a live booking in that slot's month (one free session a month). */
export function usedFreeSession(slotStartsAt: string, myBookingStarts: readonly string[]): boolean {
  const key = saMonthKey(slotStartsAt);
  return myBookingStarts.some((s) => saMonthKey(s) === key);
}

/** Groups slots by SA day, keeping their order. */
export function groupByDay<T extends { starts_at: string }>(slots: readonly T[]): { day: string; slots: T[] }[] {
  const out: { day: string; slots: T[] }[] = [];
  for (const s of slots) {
    const day = saDayKey(s.starts_at);
    const last = out[out.length - 1];
    if (last && last.day === day) last.slots.push(s);
    else out.push({ day, slots: [s] });
  }
  return out;
}
