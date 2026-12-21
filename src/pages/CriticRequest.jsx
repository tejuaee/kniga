import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api';
import { PlusIcon, XIcon } from '../components/Icons';
import { formatDate } from './Home';
import { Loading } from '../components/States';

const LINKS_MAX = 5;
const NOTE_MIN = 20;
const NOTE_MAX = 2000;

export const STATUS_TEXT = {
  pending: { label: 'Pending review', text: "We've got your request. An admin will look at it soon." },
  approved: { label: 'Approved', text: "You're a verified critic. Your reviews now carry the critic badge." },
  rejected: { label: 'Not approved', text: "This request wasn't approved. You can send a new one with more examples." },
};

/** Where a request stands: pending, approved or rejected. */
function RequestStatus({ request }) {
  const s = STATUS_TEXT[request.status];
  return (
    <section className="card-section critic-status">
      <div className="section-head">
        <h2 className="section-title">Your request</h2>
        <span className={`status-pill status-pill--${request.status}`}>{s.label}</span>
      </div>
      <p>{s.text}</p>
      <p className="muted small">Sent {formatDate(request.createdAt.slice(0, 10))}</p>
      <ul className="critic-status__links">
        {request.links.map((l) => (
          <li key={l}>
            <a href={l} target="_blank" rel="noreferrer noopener">
              {l}
            </a>
          </li>
        ))}
      </ul>
      <blockquote className="critic-status__note">{request.note}</blockquote>
    </section>
  );
}

/** `/critic`: ask to be verified as a critic, and see how the request is going. */
export function CriticRequest() {
  const [state, setState] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [links, setLinks] = useState(['']);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const noteId = useId();

  useEffect(() => {
    api('/critic-requests/mine')
      .then(setState)
      .catch(() => setLoadError(true));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api('/critic-requests', 'POST', { links: links.filter((l) => l.trim()), note });
      setState({ ...state, request: r.request, canApply: false });
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'Could not reach Kniga. Check your connection.'));
    } finally {
      setBusy(false);
    }
  };

  const setLink = (i, value) => setLinks(links.map((l, j) => (j === i ? value : l)));

  return (
    <div className="page settings-page">
      <section>
        <p className="eyebrow">Critic verification</p>
        <h1 className="serif-title serif-title--xl">Become a verified critic</h1>
        <p className="lead">
          Critics write for papers, magazines, blogs or channels. Verified critics get a badge on their profile and
          reviews.
        </p>
      </section>

      {loadError ? (
        <p className="hint">Couldn't load your request. Refresh to try again.</p>
      ) : !state ? (
        <Loading />
      ) : (
        <>
          {state.request && <RequestStatus request={state.request} />}

          {state.role !== 'reader' && !state.request && (
            <section className="card-section empty">
              <p className="serif-title">You're already verified</p>
              <p className="muted">Your account has the {state.role} role.</p>
            </section>
          )}

          {state.canApply && (
            <section className="card-section">
              <form onSubmit={submit} noValidate className="settings-form">
                <div>
                  <h2 className="section-title">{state.request ? 'Send a new request' : 'Your request'}</h2>
                  <p className="muted small settings-card__description">
                    Link up to {LINKS_MAX} reviews you've published, and tell us where you write.
                  </p>
                </div>
                {error && !Object.keys(error.fields).length && (
                  <p className="form-error" role="alert">
                    {error.message}
                  </p>
                )}
                <fieldset className="link-fields">
                  <legend className="mini-label">Links to your reviews</legend>
                  {links.map((l, i) => (
                    <div key={i} className="link-fields__row">
                      <input
                        className="input"
                        type="url"
                        inputMode="url"
                        value={l}
                        onChange={(e) => setLink(i, e.target.value)}
                        placeholder="https://"
                        aria-label={`Link ${i + 1}`}
                        aria-invalid={Boolean(error?.fields.links)}
                      />
                      {links.length > 1 && (
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => setLinks(links.filter((_, j) => j !== i))}
                          aria-label={`Remove link ${i + 1}`}
                        >
                          <XIcon size={16} />
                        </button>
                      )}
                    </div>
                  ))}
                  {error?.fields.links && <p className="field-error">{error.fields.links}</p>}
                  {links.length < LINKS_MAX && (
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => setLinks([...links, ''])}>
                      <PlusIcon size={14} /> Add another link
                    </button>
                  )}
                </fieldset>
                <div className="field">
                  <label htmlFor={noteId}>About your writing</label>
                  <textarea
                    id={noteId}
                    className="input textarea"
                    value={note}
                    maxLength={NOTE_MAX}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Where do you publish, and what do you usually review?"
                    aria-invalid={Boolean(error?.fields.note)}
                  />
                  {error?.fields.note ? (
                    <p className="field-error">{error.fields.note}</p>
                  ) : (
                    <p className="hint">
                      {note.trim().length < NOTE_MIN
                        ? `At least ${NOTE_MIN} characters.`
                        : `${note.length}/${NOTE_MAX}`}
                    </p>
                  )}
                </div>
                <div className="settings-form__foot">
                  <button
                    className="btn btn--primary btn--sm"
                    disabled={busy || !links.some((l) => l.trim()) || note.trim().length < NOTE_MIN}
                  >
                    {busy ? 'Sending…' : 'Send request'}
                  </button>
                </div>
              </form>
            </section>
          )}
        </>
      )}
      <p className="muted small">
        <Link to="/settings">Back to settings</Link>
      </p>
    </div>
  );
}
