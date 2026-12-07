import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Avatar } from './Avatar';
import { CriticBadge } from './CriticBadge';
import { LikeButton } from './LikeButton';
import { Stars } from './Stars';
import { CommentIcon, HeartIcon, RepeatIcon } from './Icons';
import { Loading } from './States';
import { timeAgo } from '../time';

const SORTS = [
  { id: 'new', label: 'Newest' },
  { id: 'popular', label: 'Popular' },
];

/** Everyone's reviews of one book, newest or most liked first, ten at a time. */
export function BookReviews({ bookId, version }) {
  const [sort, setSort] = useState('new');
  const [data, setData] = useState(null); // { reviews, total, page, hasMore }
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(false);
    api(`/books/${bookId}/reviews?sort=${sort}`)
      .then((r) => !cancelled && setData(r))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [bookId, sort, version]);

  const more = async () => {
    setLoadingMore(true);
    try {
      const r = await api(`/books/${bookId}/reviews?sort=${sort}&page=${data.page + 1}`);
      // A review written meanwhile shifts the pages by one; don't show anything twice.
      const seen = new Set(data.reviews.map((x) => x.id));
      setData({ ...r, reviews: [...data.reviews, ...r.reviews.filter((x) => !seen.has(x.id))] });
    } catch {
      setError(true);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <section className="card-section book-reviews" aria-labelledby="book-reviews-title">
      <div className="section-head">
        <h2 id="book-reviews-title" className="section-title">
          Reviews{data && data.total > 0 ? ` · ${data.total}` : ''}
        </h2>
        <div className="sort-toggle" role="group" aria-label="Sort reviews">
          {SORTS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`sort-toggle__btn${sort === s.id ? ' is-on' : ''}`}
              aria-pressed={sort === s.id}
              onClick={() => setSort(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {error && !data ? (
        <p className="hint">Couldn't load reviews. Refresh to try again.</p>
      ) : !data ? (
        <Loading />
      ) : data.reviews.length === 0 ? (
        <p className="muted">No reviews yet. Log this book with a few words to write the first one.</p>
      ) : (
        <>
          <ul className="review-list">
            {data.reviews.map((e) => (
              <BookReview key={e.id} entry={e} />
            ))}
          </ul>
          {data.hasMore && (
            <div className="feed__more">
              <button className="btn btn--secondary" onClick={more} disabled={loadingMore}>
                {loadingMore ? 'Loading…' : 'Show more reviews'}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function BookReview({ entry: e }) {
  const [social, setSocial] = useState(e.social);
  return (
    <li className="book-review">
      <Link to={`/u/${e.user.username}`} aria-label={e.user.username}>
        <Avatar user={e.user} size={36} />
      </Link>
      <div className="book-review__body">
        <div className="book-review__head">
          <Link to={`/u/${e.user.username}`} className="plain-link">
            <strong>{e.user.username}</strong>
          </Link>
          <CriticBadge user={e.user} />
          {e.rating && <Stars value={e.rating} size={13} compact />}
          {e.liked && <HeartIcon size={13} className="heart" />}
          {e.isReread && <RepeatIcon size={13} className="muted" />}
          <span className="muted small">{timeAgo(e.createdAt)}</span>
        </div>
        {e.hasSpoiler ? (
          <details className="spoiler">
            <summary>This review contains spoilers — show anyway</summary>
            <p className="review__text">{e.review}</p>
          </details>
        ) : (
          <p className="review__text">{e.review}</p>
        )}
        <div className="feed-card__foot">
          <LikeButton entryId={e.id} social={social} onChange={setSocial} />
          <Link to={`/entry/${e.id}#comments`} className="social-btn" aria-label={`${social.comments} comments`}>
            <CommentIcon size={16} />
            <span>{social.comments}</span>
          </Link>
        </div>
      </div>
    </li>
  );
}
