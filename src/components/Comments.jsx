import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api';
import { Avatar } from './Avatar';
import { XIcon } from './Icons';
import { CriticBadge } from './CriticBadge';
import { timeAgo } from '../time';

const COMMENT_MAX = 1000;

/**
 * Comment thread with a form, for a review or a list.
 * @param {object} props
 * @param {string} props.postPath  where new comments are POSTed, e.g. /entries/3/comments
 * @param {string} [props.placeholder]
 * @param {Array<{ id: number, body: string, createdAt: string, canDelete: boolean, user: { username: string, avatarUrl: string | null } }>} props.comments
 * @param {(comments: any[]) => void} props.onChange
 */
export function Comments({ postPath, placeholder = 'Add a comment', comments, onChange }) {
  const [body, setBody] = useState('');
  const [err, setErr] = useState(null);
  const [saving, setSaving] = useState(false);

  const submit = async (ev) => {
    ev.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const r = await api(postPath, 'POST', { body });
      onChange([...comments, r.comment]);
      setBody('');
    } catch (e) {
      setErr(e instanceof ApiError ? (e.fields.body ?? e.message) : 'Could not post. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (c) => {
    if (!window.confirm('Delete this comment?')) return;
    try {
      await api(`/comments/${c.id}`, 'DELETE');
      onChange(comments.filter((x) => x.id !== c.id));
    } catch {
      window.alert('Could not delete the comment. Try again.');
    }
  };

  return (
    <section className="card-section" id="comments">
      <div className="section-head">
        <h2 className="section-title">{comments.length === 1 ? '1 comment' : `${comments.length} comments`}</h2>
      </div>

      {comments.length > 0 && (
        <ul className="comments">
          {comments.map((c) => (
            <li key={c.id} className="comment">
              <Link to={`/u/${c.user.username}`} aria-label={c.user.username}>
                <Avatar user={c.user} size={32} />
              </Link>
              <div className="comment__body">
                <div className="comment__head">
                  <Link to={`/u/${c.user.username}`} className="plain-link">
                    <strong>{c.user.username}</strong>
                  </Link>
                  <CriticBadge user={c.user} />
                  <span className="muted small">{timeAgo(c.createdAt)}</span>
                  {c.canDelete && (
                    <button className="icon-btn comment__delete" onClick={() => remove(c)} aria-label="Delete comment">
                      <XIcon size={14} />
                    </button>
                  )}
                </div>
                <p className="comment__text">{c.body}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form className="comment-form" onSubmit={submit}>
        <label htmlFor="comment" className="mini-label">
          Add a comment
        </label>
        <textarea
          id="comment"
          className="input textarea textarea--short"
          value={body}
          maxLength={COMMENT_MAX}
          onChange={(e) => setBody(e.target.value)}
          placeholder={placeholder}
          aria-invalid={Boolean(err)}
        />
        <div className="bio-form__row">
          <span className="muted small">
            {body.length}/{COMMENT_MAX}
          </span>
          {err && <p className="field-error">{err}</p>}
          <button className="btn btn--primary btn--sm" disabled={saving || !body.trim()}>
            {saving ? 'Posting…' : 'Post'}
          </button>
        </div>
      </form>
    </section>
  );
}
