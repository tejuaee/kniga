// Fills an EMPTY database with demo data for the presentation (see server/tools/demo-data.js).
// Works on SQLite (default) and on Postgres (DB_CLIENT=postgres DATABASE_URL=…). Refuses a database with accounts.
//
//   npm run demo
//   DATABASE_PATH=data/demo.db npm run demo     # a separate SQLite file
import { openDb } from '../db/index.js';
import { seedDemo, DEMO_PASSWORD, DEMO_ADMIN, DEMO_CRITIC } from './demo-data.js';

// The demo accounts get confirmation emails like any sign-up. Never send them for real (they go to example.com):
// without a provider key, the mailer only prints them, and the printing is muted while seeding.
delete process.env.RESEND_API_KEY;
delete process.env.BREVO_API_KEY;
const print = console.log;
console.log = () => {};

const db = await openDb();
try {
  const r = await seedDemo(db);
  console.log = print;
  console.log(`Demo data ready: ${r.users} accounts, ${r.entries} diary entries, ${r.lists} lists.`);
  console.log(`Log in as saraa (Patron), ${DEMO_CRITIC} (critic) or ${DEMO_ADMIN} (admin). Password: ${DEMO_PASSWORD}`);
  console.log('Book covers: run `npm run covers` once (needs internet).');
} catch (err) {
  console.log = print;
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await db.close();
}
