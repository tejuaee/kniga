import { Link } from 'react-router-dom';

/**
 * A spinner with a label, announced to screen readers.
 * @param {{ label?: string, page?: boolean }} props  `page`: centred in the whole page
 */
export function Loading({ label = 'Loading…', page = false }) {
  return (
    <div className={`loading${page ? ' loading--page' : ''}`} role="status" aria-live="polite">
      <span className="loading__spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

/**
 * "Nothing here yet": says what the space is for and what to do next.
 * @param {object} props
 * @param {string} props.title
 * @param {import('react').ReactNode} [props.children]  the explanation
 * @param {import('react').ReactNode} [props.action]  usually a button or link
 * @param {boolean} [props.card]  draw it as its own card
 */
export function EmptyState({ title, children, action, card = false }) {
  return (
    <div className={`empty${card ? ' card-section' : ''}`}>
      <p className="serif-title">{title}</p>
      {children && <p className="muted empty__text">{children}</p>}
      {action}
    </div>
  );
}

/**
 * A page that couldn't be shown: not found, or failed to load.
 * @param {object} props
 * @param {string} props.title
 * @param {import('react').ReactNode} [props.children]
 * @param {string} [props.code]  big faded label, e.g. "404"
 * @param {boolean} [props.retry]  offer a reload button
 */
export function PageError({ title, children, code, retry = false }) {
  return (
    <div className="page">
      <div className="page-error card-section">
        {code && (
          <p className="page-error__code" aria-hidden="true">
            {code}
          </p>
        )}
        <h1 className="serif-title serif-title--xl">{title}</h1>
        {children && <p className="lead page-error__text">{children}</p>}
        <div className="page-error__actions">
          {retry && (
            <button className="btn btn--primary" onClick={() => window.location.reload()}>
              Try again
            </button>
          )}
          <Link to="/" className={`btn ${retry ? 'btn--secondary' : 'btn--primary'}`}>
            Go home
          </Link>
          <Link to="/search" className="btn btn--ghost">
            Search books
          </Link>
        </div>
      </div>
    </div>
  );
}

/**
 * The right error page for a failed load: a 404 says "not found", anything else offers a retry.
 * @param {{ error: { status?: number, message: string } | string, what?: string }} props
 */
export function LoadError({ error, what = 'page' }) {
  const status = typeof error === 'string' ? 0 : (error.status ?? 0);
  const message = typeof error === 'string' ? error : error.message;
  if (status === 404)
    return (
      <PageError code="404" title={message}>
        It may have been deleted, made private, or the link may be wrong.
      </PageError>
    );
  return (
    <PageError title={`Couldn't load this ${what}`} retry>
      {status ? message : 'Check your connection and try again.'}
    </PageError>
  );
}
