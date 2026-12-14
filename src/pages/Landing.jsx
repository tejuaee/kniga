import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Logo } from '../components/Logo';
import { Cover } from '../components/Cover';
import { Stars } from '../components/Stars';
import { Avatar } from '../components/Avatar';
import { Loading } from '../components/States';
import { CriticBadge } from '../components/CriticBadge';
import { formatDate } from './Home';

const STEPS = [
  { n: '01', title: 'Log what you read', text: 'Keep a diary of every book, with the date, a rating and a few words.' },
  {
    n: '02',
    title: 'Rate and review',
    text: 'Half-star ratings, tags and reviews, with spoilers hidden until clicked.',
  },
  { n: '03', title: 'Follow readers', text: 'See what friends and critics are reading, and make lists to share.' },
];

/** The front page for visitors who aren't signed in: what Kniga is, what people read, and the way in. */
export function Landing() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api('/landing')
      .then(setData)
      .catch(() => setFailed(true));
  }, []);

  return (
    <div className="landing">
      <header className="auth__top">
        <Logo />
        <nav className="auth__links">
          <Link to="/login">Log in</Link>
          <Link to="/signup" className="btn btn--secondary btn--sm">
            Create account
          </Link>
        </nav>
      </header>

      <main className="landing__main">
        <section className="landing-hero">
          <div className="landing-hero__text">
            <p className="eyebrow">A social network for books</p>
            <h1 className="serif-title serif-title--xxl">Track the books you read. Tell your friends what's good.</h1>
            <p className="lead">
              Kniga is a reading diary you share. Log each book, rate it, write a review and follow readers whose taste
              you trust.
            </p>
            <div className="landing-hero__actions">
              <Link to="/signup" className="btn btn--primary">
                Get started — it's free
              </Link>
              <Link to="/login" className="btn btn--ghost">
                I have an account
              </Link>
            </div>
            {data && data.totals.logs > 0 && (
              <p className="landing-hero__totals muted small">
                {data.totals.readers} {data.totals.readers === 1 ? 'reader' : 'readers'} · {data.totals.logs}{' '}
                {data.totals.logs === 1 ? 'book logged' : 'books logged'} · {data.totals.reviews}{' '}
                {data.totals.reviews === 1 ? 'review' : 'reviews'}
              </p>
            )}
          </div>
          <div className="landing-hero__stack" aria-hidden="true">
            {data?.popular.slice(0, 3).map((b, i) => (
              <div key={b.id} className={`landing-hero__book landing-hero__book--${i}`}>
                <Cover book={b} size="lg" />
              </div>
            ))}
          </div>
        </section>

        <ol className="landing-steps">
          {STEPS.map((s) => (
            <li key={s.n} className="landing-step">
              <span className="landing-step__n">{s.n}</span>
              <strong className="landing-step__title">{s.title}</strong>
              <p className="muted">{s.text}</p>
            </li>
          ))}
        </ol>

        {!data && !failed && <Loading />}

        {data && data.popular.length > 0 && (
          <section className="card-section">
            <div className="section-head">
              <div>
                <p className="eyebrow">Popular on Kniga</p>
                <h2 className="serif-title">Books readers are logging</h2>
              </div>
            </div>
            <ul className="landing-popular">
              {data.popular.map((b) => (
                <li key={b.id}>
                  {/* Book pages need an account: send the visitor to sign up, then on to the book. */}
                  <Link to={`/signup?next=${encodeURIComponent(`/book/${b.id}`)}`} className="landing-popular__book">
                    <Cover book={b} size="lg" />
                    <span className="landing-popular__title">{b.title}</span>
                    <span className="muted small">
                      {b.readers ? `${b.readers} ${b.readers === 1 ? 'reader' : 'readers'}` : b.author}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {data && (
          <section className="card-section">
            <div className="section-head">
              <div>
                <p className="eyebrow">Just reviewed</p>
                <h2 className="serif-title">New reviews</h2>
              </div>
            </div>
            {data.reviews.length ? (
              <ul className="landing-reviews">
                {data.reviews.map((r) => (
                  <li key={r.id} className="landing-review">
                    <Cover book={r.book} size="sm" />
                    <div className="landing-review__body">
                      <p className="landing-review__book">
                        <strong>{r.book.title}</strong>
                        {r.book.year && <span className="title-year"> {r.book.year}</span>}
                      </p>
                      <p className="landing-review__by">
                        <Avatar user={r.user} size={22} />
                        <span>{r.user.username}</span>
                        <CriticBadge user={r.user} />
                        {r.rating !== null && <Stars value={r.rating} size={13} compact />}
                      </p>
                      <p className="landing-review__text">{r.excerpt}</p>
                      <span className="muted small">{formatDate(r.createdAt.slice(0, 10))}</span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No reviews yet. Be the first to write one.</p>
            )}
          </section>
        )}

        <section className="landing-cta">
          <h2 className="serif-title serif-title--xl">Start your reading diary.</h2>
          <p className="lead">It takes a minute. Log the last book you finished and see where it takes you.</p>
          <Link to="/signup" className="btn btn--primary">
            Create a free account
          </Link>
        </section>
      </main>

      <footer className="auth__footer">
        <span>Book data and covers from Open Library</span>
        <span>Kniga · {new Date().getFullYear()}</span>
      </footer>
    </div>
  );
}
