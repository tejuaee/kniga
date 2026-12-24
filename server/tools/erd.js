// Builds docs/ERD.md (a Mermaid ER diagram) from server/db/schema.sqlite.sql, so the diagram always matches
// the real tables. `npm run erd` rewrites the file; server/test/erd.test.js fails when it's out of date.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..', '..');
export const SCHEMA = join(ROOT, 'server', 'db', 'schema.sqlite.sql');
export const OUT = join(ROOT, 'docs', 'ERD.md');

// For tables whose schema has no comment above them.
/** @type {Record<string, string>} */
const DESCRIPTIONS = {
  users: "Readers' accounts. role: reader, critic (approved by an admin) or admin.",
  sessions: 'Signed-in browsers. Only a hash of the session cookie is stored.',
  email_verifications: 'Links that confirm an email address (sign-up, changed email).',
  books: 'The book catalog, filled from Open Library.',
  log_entries: 'Diary entries: a reader read a book on a day, with a rating, review, spoiler and re-read flags.',
  tags: 'Tag names, shared by every reader.',
  entry_tags: 'Which tags a diary entry has.',
  user_books: "A reader's status for a book: read, liked (♥), want to read.",
  favorite_books: "A profile's Top 4 books (position 1–4).",
  comments: 'Comments on reviews and lists (see target_type).',
};

/**
 * @typedef {object} Column
 * @property {string} name
 * @property {string} type
 * @property {string[]} keys      PK / FK / UK
 * @property {string} [note]      allowed values, from a CHECK (x IN (...))
 * @property {string} [ref]       table it points at
 * @property {boolean} nullable
 */
/** @typedef {{ name: string, columns: Column[], comment: string }} Table */

/**
 * Reads the CREATE TABLE statements (and the comment lines just above each one).
 * @param {string} sql
 * @returns {Table[]}
 */
export function parseSchema(sql) {
  /** @type {Table[]} */
  const tables = [];
  const re = /((?:^--.*\n)*)CREATE TABLE IF NOT EXISTS (\w+) \(\n([\s\S]*?)\n\);/gm;
  for (const m of sql.matchAll(re)) {
    const [, commentBlock = '', name = '', body = ''] = m;
    const comment = commentBlock
      .split('\n')
      .map((l) => l.replace(/^--\s?/, '').trim())
      .filter(Boolean)
      .join(' ');
    /** @type {Column[]} */
    const columns = [];
    /** @type {string[]} */
    const tableKeys = [];
    for (const raw of body.split('\n')) {
      const line = raw.trim().replace(/,$/, '');
      if (!line) continue;
      const pk = /^PRIMARY KEY \(([^)]+)\)/.exec(line);
      if (pk) {
        tableKeys.push(...(pk[1] ?? '').split(',').map((c) => `PK:${c.trim()}`));
        continue;
      }
      const uk = /^UNIQUE \(([^)]+)\)/.exec(line);
      if (uk) {
        const cols = (uk[1] ?? '').split(',').map((c) => c.trim());
        if (cols.length === 1) tableKeys.push(`UK:${cols[0]}`);
        continue;
      }
      if (/^(CHECK|FOREIGN|CONSTRAINT)\b/.test(line)) continue;
      const col = /^(\w+)\s+(\w+)(.*)$/.exec(line);
      if (!col) continue;
      const [, colName = '', type = '', rest = ''] = col;
      /** @type {string[]} */
      const keys = [];
      if (/PRIMARY KEY/.test(rest)) keys.push('PK');
      const ref = /REFERENCES (\w+)\(/.exec(rest)?.[1];
      if (ref) keys.push('FK');
      if (/\bUNIQUE\b/.test(rest)) keys.push('UK');
      const values = /CHECK \(\w+ IN \(([^)]+)\)\)/.exec(rest)?.[1];
      columns.push({
        name: colName,
        type,
        keys,
        ref,
        note: values
          ? values
              .replace(/'/g, '')
              .split(/\s*,\s*/)
              .join(' | ')
          : undefined,
        nullable: !/NOT NULL|PRIMARY KEY/.test(rest),
      });
    }
    for (const k of tableKeys) {
      const [kind = '', colName] = k.split(':');
      const c = columns.find((x) => x.name === colName);
      if (c && !c.keys.includes(kind)) c.keys.unshift(kind);
    }
    tables.push({ name, columns, comment: comment || DESCRIPTIONS[name] || '' });
  }
  return tables;
}

/**
 * The Markdown page: a Mermaid diagram plus a short table list.
 * @param {Table[]} tables
 */
export function renderErd(tables) {
  const lines = ['erDiagram'];
  for (const t of tables) {
    lines.push(`  ${t.name} {`);
    for (const c of t.columns) {
      const keys = c.keys.length ? ` ${c.keys.join(', ')}` : '';
      const note = c.note ? ` "${c.note}"` : c.nullable ? ' "optional"' : '';
      lines.push(`    ${c.type} ${c.name}${keys}${note}`);
    }
    lines.push('  }');
  }
  for (const t of tables) {
    for (const c of t.columns) {
      if (!c.ref) continue;
      // A unique or primary-key FK on its own is one-to-one; otherwise one-to-many.
      const single =
        c.keys.includes('UK') || (c.keys.includes('PK') && t.columns.filter((x) => x.keys.includes('PK')).length === 1);
      const many = single ? '|o' : 'o{';
      lines.push(`  ${c.ref} ||--${many} ${t.name} : "${c.name}"`);
    }
  }

  const list = tables.map((t) => `| \`${t.name}\` | ${(t.comment || '—').replace(/\|/g, '\\|')} |`).join('\n');

  return `<!-- Generated by \`npm run erd\` from server/db/schema.sqlite.sql. Don't edit by hand: change the schema
     (both schema.sqlite.sql and schema.postgres.sql), then run \`npm run erd\`. A test fails if this file is stale. -->

# Kniga — database (ERD)

Every table in the database, with its columns and links. GitHub draws the diagram; in other editors, paste the
code block into [mermaid.live](https://mermaid.live).

PK = primary key, FK = foreign key (points at another table), UK = unique. "optional" columns can be empty (NULL).

\`\`\`mermaid
${lines.join('\n')}
\`\`\`

Likes, dislikes, comments and notifications point at what they're about with \`target_type\` (\`entry\` or \`list\`)
and \`target_id\`. That link can't be a foreign key, so it isn't drawn: \`target_type = 'entry'\` means
\`log_entries.id\`, \`'list'\` means \`lists.id\`.

## Tables

| Table | What it holds |
| ----- | ------------- |
${list}
`;
}

export const buildErd = () => renderErd(parseSchema(readFileSync(SCHEMA, 'utf8')));

if (process.argv[1] === import.meta.filename) {
  writeFileSync(OUT, buildErd());
  console.log(`Wrote ${OUT}`);
}
