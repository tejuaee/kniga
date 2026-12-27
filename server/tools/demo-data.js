// Demo data for the presentation: 10 readers, 100+ diary entries, lists, follows, likes, comments, one approved
// critic, one pending critic request and one admin. Everything goes through the real API (an in-process app on a
// random port), so it obeys the same rules as the site. Only what the site can't do by design is written directly:
// the admin role, the Patron flag and confirmed emails.
//
// Used by `npm run demo` (server/tools/seed-demo.js) and by server/test/demo-data.test.js.
/** @import { Db } from '../types.js' */
import { createApp } from '../app.js';

/** Every demo account uses this password. */
export const DEMO_PASSWORD = 'kniga2026';
export const DEMO_ADMIN = 'admin';
export const DEMO_CRITIC = 'dulmaa_critic';
export const DEMO_READERS = ['saraa', 'bat_erdene', 'nomin', 'temuulen', 'anu_reads', 'khulan', 'ganbold', 'oyuka'];

const REVIEWS = [
  'Нэг амьсгаагаар уншлаа. Төгсгөл нь гайхалтай.',
  'Эхний хагас удаан ч сүүлдээ маш сонирхолтой болсон.',
  'Дүрүүд нь амьд, хэл найруулга нь сайхан.',
  'Дахин унших ном. Найзууддаа санал болгоно.',
  'Хүлээж байснаас арай сул байлаа.',
  'Сэтгэл хөдөлгөм, бодуулам зохиол.',
  '',
  '',
];
const TAGS = ['classic', 'sci-fi', 'favourite', 'russian', 'fantasy', 'mystery', 'school', 'reread'];

/** Small deterministic random numbers, so every demo database looks the same. */
function rng(seed = 7) {
  let s = seed;
  return (/** @type {number} */ n) => {
    s = (s * 9301 + 49297) % 233280;
    return Math.floor((s / 233280) * n);
  };
}

/**
 * @param {Db} db
 * @param {{ today?: string }} [options]  today: the newest diary date (YYYY-MM-DD); entries go back ~11 months from it
 * @returns {Promise<{ users: number, entries: number, lists: number }>}
 */
export async function seedDemo(db, { today = new Date().toISOString().slice(0, 10) } = {}) {
  const existing = await db.get('SELECT COUNT(*) AS n FROM users');
  if (Number(existing?.n) > 0) throw new Error('The database already has accounts. Demo data goes into an empty one.');

  const server = createApp(db, {
    signupLimit: 1000,
    google: null,
    payments: { mode: 'demo' },
    openLibrary: async () => {
      throw new Error('offline');
    },
  }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a TCP address');
  const base = `http://127.0.0.1:${address.port}/api`;

  /** A tiny browser: keeps its session cookie. Throws on any error, so bad demo data never goes unnoticed. */
  const client = () => {
    let cookie = '';
    /** @returns {Promise<any>} the JSON answer */
    return async (/** @type {string} */ path, method = 'GET', /** @type {unknown} */ body = undefined) => {
      const res = await fetch(base + path, {
        method,
        headers: { ...(method !== 'GET' ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
        body: method !== 'GET' ? JSON.stringify(body ?? {}) : undefined,
      });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${JSON.stringify(json)}`);
      return json;
    };
  };

  try {
    const books = /** @type {{ id: number, title: string }[]} */ (
      await db.all('SELECT id, title FROM books ORDER BY id')
    );
    const idOf = (/** @type {string} */ title) => books.find((b) => b.title === title)?.id;
    const ids = (/** @type {string[]} */ titles) => titles.map(idOf).filter((x) => x !== undefined);

    const names = [...DEMO_READERS, DEMO_CRITIC, DEMO_ADMIN];
    /** @type {Record<string, ReturnType<typeof client>>} */
    const as = {};
    for (const name of names) {
      as[name] = client();
      await as[name]('/auth/register', 'POST', {
        username: name,
        email: `${name}@example.com`,
        password: DEMO_PASSWORD,
      });
    }
    await db.run('UPDATE users SET email_verified_at = ?', [new Date().toISOString()]);
    await db.run(`UPDATE users SET role = 'admin' WHERE username = ?`, [DEMO_ADMIN]);
    await db.run('UPDATE users SET is_patron = 1 WHERE username = ?', ['saraa']);

    // They joined one after another over the last ten months, so the admin charts have something to show.
    for (const [i, name] of names.toReversed().entries())
      await db.run('UPDATE users SET created_at = ? WHERE username = ?', [
        new Date(Date.parse(`${today}T12:00:00Z`) - i * i * 3.6 * 864e5).toISOString(),
        name,
      ]);

    // Two readers bought a membership in the demo checkout (test payments on the admin page).
    for (const [name, plan] of [
      ['nomin', 'year'],
      ['khulan', 'month'],
    ]) {
      const { ref } = await as[name]('/patron/checkout', 'POST', { plan });
      await as[name]('/patron/confirm', 'POST', { ref });
    }

    // Diary entries: the eight readers and the critic, one every few days going back from today.
    const rand = rng();
    const end = new Date(`${today}T12:00:00Z`);
    const dayBefore = (/** @type {number} */ n) => new Date(end.getTime() - n * 86400000).toISOString().slice(0, 10);
    /** @type {{ id: number, owner: string }[]} */
    const entries = [];
    let k = 0;
    for (const name of [...DEMO_READERS, DEMO_CRITIC]) {
      const count = name === 'saraa' ? 24 : 11 + rand(4);
      for (let i = 0; i < count; i++) {
        const tags = [TAGS[rand(TAGS.length)], TAGS[rand(TAGS.length)]];
        const { entry } = await as[name]('/logs', 'POST', {
          bookId: books[rand(books.length)].id,
          readOn: dayBefore((k++ * 3) % 330),
          rating: (5 + rand(6)) / 2,
          review: REVIEWS[rand(REVIEWS.length)],
          hasSpoiler: rand(10) === 0,
          liked: rand(3) === 0,
          tags: [...new Set(tags)],
        });
        entries.push({ id: entry.id, owner: name });
      }
    }

    // Follows, review likes and a few comments.
    const readers = [...DEMO_READERS, DEMO_CRITIC];
    for (const a of readers) for (const b of readers) if (a !== b && rand(2)) await as[a](`/users/${b}/follow`, 'PUT');
    for (const e of entries.slice(0, 80)) {
      const liker = readers[rand(readers.length)];
      if (liker !== e.owner) await as[liker](`/entries/${e.id}/like`, 'PUT');
    }
    for (const e of entries.slice(0, 12)) {
      const who = readers[(readers.indexOf(e.owner) + 1) % readers.length];
      await as[who](`/entries/${e.id}/comments`, 'POST', { body: 'Сайхан бичжээ! Би ч бас уншмаар байна.' });
    }

    // Lists.
    const classics = await as.saraa('/lists', 'POST', {
      title: 'Заавал унших сонгодог зохиол',
      description: 'Оюутан бүрийн унших ёстой 8 ном',
      isPublic: true,
      isRanked: true,
      bookIds: ids([
        'Crime and Punishment',
        'War and Peace',
        'Anna Karenina',
        'The Brothers Karamazov',
        'Pride and Prejudice',
        'Jane Eyre',
        'Moby Dick',
        'Don Quixote',
      ]),
    });
    await as.nomin('/lists', 'POST', {
      title: 'Шинжлэх ухааны уран зөгнөл',
      description: 'Сансар, ирээдүй',
      isPublic: true,
      bookIds: ids(['Dune', 'Project Hail Mary', 'Nineteen Eighty-Four', 'Frankenstein']),
    });
    await as.khulan('/lists', 'POST', {
      title: 'Детектив',
      isPublic: true,
      bookIds: ids(['And Then There Were None', 'Murder on the Orient Express', 'Gone Girl']),
    });
    await as.nomin(`/lists/${classics.list.id}/like`, 'PUT');
    await as.khulan(`/lists/${classics.list.id}/like`, 'PUT');
    await as.khulan(`/lists/${classics.list.id}/comments`, 'POST', { body: 'Гайхалтай жагсаалт!' });

    // Profile.
    await as.saraa('/users/me', 'PATCH', { bio: 'Сонгодог уран зохиол, детектив. Жилд 50 ном уншихыг зорьж байна.' });
    await as.saraa('/users/me/favorites', 'PUT', {
      bookIds: ids(['The Brothers Karamazov', 'Dune', 'The Little Prince', 'Jane Eyre']),
    });

    // Critics: one approved by the admin, one still waiting (to show on the admin page).
    await as[DEMO_CRITIC]('/critic-requests', 'POST', {
      links: ['https://example.com/dulmaa/reviews'],
      note: 'Сонинд 3 жил номын шүүмж бичсэн.',
    });
    await as.ganbold('/critic-requests', 'POST', {
      links: ['https://example.com/ganbold/blog'],
      note: 'Өөрийн блог дээр 40 гаруй шүүмж бичсэн.',
    });
    const { requests } = await as[DEMO_ADMIN]('/admin/critic-requests');
    const critic = requests.find((/** @type {any} */ r) => (r.user?.username ?? r.username) === DEMO_CRITIC);
    await as[DEMO_ADMIN](`/admin/critic-requests/${critic.id}/approve`, 'POST');

    const lists = await db.get('SELECT COUNT(*) AS n FROM lists');
    return { users: names.length, entries: entries.length, lists: Number(lists?.n) };
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}
