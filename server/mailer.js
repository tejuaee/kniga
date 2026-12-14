/**
 * Email (week 14: real delivery).
 *
 * Every message is kept in `outbox` (tests read it). Where it goes depends on the environment:
 *
 *   RESEND_API_KEY + MAIL_FROM   sent through Resend (https://resend.com)
 *   BREVO_API_KEY  + MAIL_FROM   sent through Brevo (https://brevo.com)
 *   neither                      printed to the server console (development)
 *
 * MAIL_FROM is the sender, e.g. `Kniga <no-reply@kniga.example>`. Its domain must be verified with the provider
 * (SPF and DKIM records), or Gmail puts the mail in spam or rejects it.
 *
 * A failed delivery is logged, never thrown: signing up or asking for a reset link must not fail because the
 * email provider is down, and the answer to /forgot must not reveal whether an account exists.
 */
/** @typedef {{ to: string, subject: string, text: string, link?: string }} Mail */
/** @typedef {{ name: 'resend' | 'brevo', apiKey: string, from: { name: string, email: string } }} MailProvider */
/** @typedef {(url: string, init: RequestInit) => Promise<Response>} Fetch */

/** @type {Mail[]} */
export const outbox = [];

/**
 * @param {Mail} mail
 * @param {{ env?: NodeJS.ProcessEnv, fetch?: Fetch }} [deps]  for tests
 */
export async function send(mail, { env = process.env, fetch = globalThis.fetch } = {}) {
  outbox.push(mail);
  if (env.NODE_ENV === 'test') return;
  /** @type {MailProvider | null} */
  let provider;
  try {
    provider = mailProviderFromEnv(env);
  } catch (err) {
    console.error(`✉️  Email to ${mail.to} not sent: ${err instanceof Error ? err.message : err}`);
    return;
  }
  if (!provider) {
    console.log(`\n✉️  Email to ${mail.to}\n   Subject: ${mail.subject}\n   ${mail.text.replace(/\n/g, '\n   ')}\n`);
    return;
  }
  try {
    await deliver(provider, mail, fetch);
  } catch (err) {
    console.error(`✉️  Email to ${mail.to} failed (${provider.name}): ${err instanceof Error ? err.message : err}`);
  }
}

/**
 * Which provider the environment asks for, or null for console-only.
 * @param {NodeJS.ProcessEnv} env
 * @returns {MailProvider | null}
 * @throws {Error} when an API key is set but MAIL_FROM is missing or malformed
 */
export function mailProviderFromEnv(env) {
  const name = env.RESEND_API_KEY ? 'resend' : env.BREVO_API_KEY ? 'brevo' : null;
  if (!name) return null;
  const apiKey = /** @type {string} */ (name === 'resend' ? env.RESEND_API_KEY : env.BREVO_API_KEY);
  const from = parseAddress(env.MAIL_FROM ?? '');
  if (!from) throw new Error('MAIL_FROM must be set to a sender like "Kniga <no-reply@your-domain>".');
  return { name, apiKey, from };
}

/**
 * `Kniga <no-reply@x.com>` or `no-reply@x.com` → { name, email }.
 * @param {string} value
 */
export function parseAddress(value) {
  const m = value.trim().match(/^(?:"?([^"<]*?)"?\s*<([^<>\s]+@[^<>\s]+)>|([^<>\s]+@[^<>\s]+))$/);
  if (!m) return null;
  return { name: (m[1] ?? '').trim() || 'Kniga', email: m[2] ?? m[3] };
}

/**
 * Sends one message through the provider's HTTP API.
 * @param {MailProvider} provider
 * @param {Mail} mail
 * @param {Fetch} fetch
 */
export async function deliver(provider, mail, fetch) {
  const html = toHtml(mail);
  /** @type {{ url: string, headers: Record<string, string>, body: unknown }} */
  const request =
    provider.name === 'resend'
      ? {
          url: 'https://api.resend.com/emails',
          headers: { Authorization: `Bearer ${provider.apiKey}` },
          body: {
            from: `${provider.from.name} <${provider.from.email}>`,
            to: [mail.to],
            subject: mail.subject,
            text: mail.text,
            html,
          },
        }
      : {
          url: 'https://api.brevo.com/v3/smtp/email',
          headers: { 'api-key': provider.apiKey },
          body: {
            sender: provider.from,
            to: [{ email: mail.to }],
            subject: mail.subject,
            textContent: mail.text,
            htmlContent: html,
          },
        };
  const res = await fetch(request.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...request.headers },
    body: JSON.stringify(request.body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 300);
    throw new Error(`HTTP ${res.status}${detail ? `: ${detail}` : ''}`);
  }
}

/** @param {string} s */
const escapeHtml = (s) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

/**
 * The HTML part: the same words as the text part, with the link as a button. Mail with both parts is less
 * likely to be marked as spam than text-only or HTML-only mail.
 * @param {Mail} mail
 */
export function toHtml(mail) {
  const paragraphs = mail.text
    .split(/\n{2,}/)
    .map((p) => {
      const safe = escapeHtml(p).replace(/\n/g, '<br>');
      return mail.link && p.includes(mail.link)
        ? `<p><a href="${escapeHtml(mail.link)}" style="display:inline-block;padding:10px 18px;background:#2f5d50;color:#fff;border-radius:6px;text-decoration:none">${escapeHtml(mail.subject)}</a></p><p style="font-size:13px;color:#666">${safe}</p>`
        : `<p>${safe}</p>`;
    })
    .join('\n');
  return `<!doctype html><html><body style="font-family:Georgia,serif;font-size:16px;line-height:1.5;color:#222;max-width:560px">\n${paragraphs}\n</body></html>`;
}

export function appUrl() {
  return process.env.APP_URL ?? 'http://localhost:5173';
}
