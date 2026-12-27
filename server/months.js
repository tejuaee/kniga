import { now } from './db/index.js';

/**
 * `months` after `iso`, on the same day of the month, or the month's last day when it is shorter (31 Jan → 28 Feb).
 * @param {string} iso
 * @param {number} months
 */
export function addMonths(iso, months) {
  const d = new Date(iso);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  if (d.getUTCDate() !== day) d.setUTCDate(0);
  return d.toISOString();
}

/** This month and the eleven before it, oldest first, as 'YYYY-MM'. */
export function lastTwelveMonths() {
  const first = `${now().slice(0, 7)}-01T00:00:00.000Z`;
  return Array.from({ length: 12 }, (_, i) => addMonths(first, i - 11).slice(0, 7));
}

/**
 * Rows of `{ month, n }` as one number per month, 0 where a month has no row.
 * @param {string[]} months
 * @param {import('./types.js').Row[]} rows
 */
export const fillMonths = (months, rows) =>
  months.map((month) => ({ month, n: Number(rows.find((r) => r.month === month)?.n ?? 0) }));
