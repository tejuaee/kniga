/**
 * Sends email. Which way is chosen by environment variables:
 *
 *   RESEND_API_KEY set  → Resend (https://resend.com). Needs a verified domain to mail anyone but yourself.
 *   BREVO_API_KEY set   → Brevo (https://brevo.com). A verified single sender address is enough.
 *   neither             → development: the message is printed to the server console.
 *
 * MAIL_FROM is the sender, e.g. "Kniga <hello@example.com>". It must be an address the provider has verified.
 *
 * `send` never waits for the provider and never throws: callers like "forgot password" must answer the same
 * way whether or not the email exists, and a slow or failing provider must not change that. Failures are logged.
 * Every message is also kept in `outbox` (tests read it).
 */
/** @typedef {{ to: string, subject: string, text: string, link?: string }} Mail */
/** @typedef {(mail: Mail, env: NodeJS.ProcessEnv, fetchFn: typeof fetch) => Promise<void>} Transport */

/** @type {Mail[]} */
export const outbox = [];

/** @param {Mail} mail */
export function send(mail) {
  outbox.push(mail);
  if (process.env.NODE_ENV === 'test') return;
  const transport = pickTransport(process.env);
  if (!transport) {
    console.log(`\n✉️  Email to ${mail.to}\n   Subject: ${mail.subject}\n   ${mail.text.replace(/\n/g, '\n   ')}\n`);
    return;
  }
  transport(mail, process.env, fetch).catch((/** @type {unknown} */ err) => {
    console.error(`Email to ${mail.to} failed: ${err instanceof Error ? err.message : String(err)}`);
  });
}

/**
 * @param {NodeJS.ProcessEnv} env
 * @returns {Transport | undefined}
 */
export function pickTransport(env) {
  if (env.RESEND_API_KEY) return sendWithResend;
  if (env.BREVO_API_KEY) return sendWithBrevo;
  return undefined;
}

/** @type {Transport} */
export async function sendWithResend(mail, env, fetchFn) {
  const res = await fetchFn('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: sender(env), to: [mail.to], subject: mail.subject, text: mail.text }),
  });
  if (!res.ok) throw new Error(`Resend answered ${res.status}: ${await res.text()}`);
}

/** @type {Transport} */
export async function sendWithBrevo(mail, env, fetchFn) {
  const { name, email } = parseAddress(sender(env));
  const res = await fetchFn('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY ?? '', 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: name ? { name, email } : { email },
      to: [{ email: mail.to }],
      subject: mail.subject,
      textContent: mail.text,
    }),
  });
  if (!res.ok) throw new Error(`Brevo answered ${res.status}: ${await res.text()}`);
}

/** @param {NodeJS.ProcessEnv} env */
function sender(env) {
  if (!env.MAIL_FROM) throw new Error('Set MAIL_FROM to a sender address the email provider has verified.');
  return env.MAIL_FROM;
}

/**
 * "Kniga <hi@example.com>" → { name: 'Kniga', email: 'hi@example.com' }; a bare address has no name.
 * @param {string} address
 */
export function parseAddress(address) {
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(address);
  return m ? { name: m[1].replace(/^"|"$/g, ''), email: m[2] } : { name: '', email: address.trim() };
}

export function appUrl() {
  return process.env.APP_URL ?? 'http://localhost:5173';
}
