/** 'YYYY-MM' → "Mar" (or "March 2026" with `long`). */
export const monthName = (month, long = false) =>
  new Date(`${month}-15T12:00:00Z`).toLocaleDateString(
    'en',
    long ? { month: 'long', year: 'numeric' } : { month: 'short' },
  );

/**
 * One bar per month with its number on top.
 * @param {{ months: { month: string, n: number }[], label: string }} props  label: what is counted, e.g. "books read"
 */
export function MonthBars({ months, label }) {
  const max = Math.max(1, ...months.map((m) => m.n));
  const summary = months.map((m) => `${monthName(m.month, true)}: ${m.n}`).join(', ');
  return (
    <figure className="month-bars" role="img" aria-label={`${label} by month. ${summary}`}>
      <div className="ratings__bars" aria-hidden="true">
        {months.map((m) => (
          <div key={m.month} className="ratings__col" title={`${monthName(m.month, true)}: ${m.n} ${label}`}>
            <span className="ratings__count">{m.n || ''}</span>
            <span
              className="ratings__bar"
              style={{ height: `${(m.n / max) * 85}%` }}
              data-empty={m.n === 0 || undefined}
            />
          </div>
        ))}
      </div>
      <div className="month-bars__labels" aria-hidden="true">
        {months.map((m) => (
          <span key={m.month}>{monthName(m.month)}</span>
        ))}
      </div>
    </figure>
  );
}
