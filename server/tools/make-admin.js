// Gives a reader the admin role, so they can open /admin (critic requests, comments, Patrons).
// The first admin has to be made this way; after that, admins can change roles on /admin → Members.
//
//   npm run make-admin -- <username>            make them an admin
//   npm run make-admin -- <username> --remove   back to a reader
import { openDb } from '../db/index.js';

const username = process.argv[2];
const remove = process.argv.includes('--remove');
if (!username || username.startsWith('-')) {
  console.error('Usage: npm run make-admin -- <username> [--remove]');
  process.exit(1);
}

const db = await openDb();
try {
  const user = await db.get('SELECT id, username, role FROM users WHERE lower(username) = lower(?)', [username]);
  if (!user) {
    console.error(`No reader called "${username}".`);
    process.exitCode = 1;
  } else {
    await db.run('UPDATE users SET role = ? WHERE id = ?', [remove ? 'reader' : 'admin', user.id]);
    console.log(remove ? `${user.username} is a reader again.` : `${user.username} is now an admin.`);
  }
} finally {
  await db.close();
}
