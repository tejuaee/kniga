import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import { Cover } from '../components/Cover';
import { Stars } from '../components/Stars';
import { Avatar } from '../components/Avatar';
import { LikeButton } from '../components/LikeButton';
import { HeartIcon, RepeatIcon } from '../components/Icons';
import { Comments } from '../components/Comments';
import { formatDate } from './Home';

/** `/entry/:id`: one reader's log / review, with likes and comments. */
export function EntryPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setData(null);
    setError(null);
    api(`/entries/${id}`)
      .then(setData)
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load this review.'));
  }, [id]);

  // Jump to the comments when arriving from a "comment" link
  useEffect(() => {
    if (data && window.location.hash === '#comments') document.getElementById('comments')?.scrollIntoView();
  }, [data]);

  if (error) {
    return (
      <div className="page">
        <div className="empty card-section">
          <p className="serif-title">{error}</p>
          <Link to="/" className="section-link">
            Back home
          </Link>
        </div>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="page">
        <p className="hint">Loading…</p>
      </div>
    );
  }

  const { entry: e, comments } = data;
  const setSocial = (social) => setData({ ...data, entry: { ...e, social } });
  const date = e.readOn ?? e.createdAt.slice(0, 10);

  return (
    <div className="page entry-page">
      <section className="entry-page__main card-section">
        <Link to={`/book/${e.book.id}`} className="entry-page__cover" aria-label={e.book.title}>
          <Cover book={e.book} size="md" />
        </Link>
        <div className="entry-page__body">
          <Link to={`/u/${e.user.username}`} className="feed-card__who">
            <Avatar user={e.user} size={28} />
            <span>
              {e.isReread ? 'Re-read' : 'Read'} by <strong>{e.user.username}</strong>
            </span>
          </Link>
          <h1 className="serif-title serif-title--xl">
            <Link to={`/book/${e.book.id}`} className="plain-link">
              {e.book.title}
            </Link>
            {e.book.year && <span className="title-year"> {e.book.year}</span>}
          </h1>
          <div className="review__line">
            {e.rating && <Stars value={e.rating} size={16} compact />}
            {e.liked && <HeartIcon size={15} className="heart" />}
            {e.isReread && <RepeatIcon size={15} className="muted" />}
            <span className="muted small">{formatDate(date)}</span>
          </div>
          {e.review ? (
            e.hasSpoiler ? (
              <details className="spoiler">
                <summary>This review contains spoilers — show anyway</summary>
                <p className="review__text">{e.review}</p>
              </details>
            ) : (
              <p className="review__text">{e.review}</p>
            )
          ) : (
            <p className="muted">No review, just a log.</p>
          )}
          {e.tags.length > 0 && (
            <div className="tag-row">
              {e.tags.map((t) => (
                <span key={t} className="tag tag--sm">
                  {t}
                </span>
              ))}
            </div>
          )}
          <div className="feed-card__foot">
            <LikeButton entryId={e.id} social={e.social} onChange={setSocial} />
            <span className="muted small">
              {e.social.likes === 1 ? '1 like' : `${e.social.likes} likes`} ·{' '}
              {e.social.dislikes === 1 ? '1 dislike' : `${e.social.dislikes} dislikes`}
            </span>
          </div>
        </div>
      </section>

      <Comments
        postPath={`/entries/${e.id}/comments`}
        placeholder="Say something about this review"
        comments={comments}
        onChange={(next) =>
          setData({ ...data, comments: next, entry: { ...e, social: { ...e.social, comments: next.length } } })
        }
      />
    </div>
  );
}
