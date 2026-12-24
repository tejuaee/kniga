// Settings read from the environment when the server runs online (week 14: deployment).
import { mailProviderFromEnv } from './mailer.js';

/**
 * Express's "trust proxy" setting from TRUST_PROXY. On a host like Render the app sits behind a proxy, so
 * without this every visitor has the proxy's IP (and shares one rate limit) and HTTPS looks like plain HTTP.
 *
 *   (unset)            'loopback': only a proxy on this machine (Vite in development)
 *   1, 2, …            trust that many proxies in front of the app (Render: 1)
 *   true / false       trust every proxy / none
 *   anything else      a comma-separated list of addresses or subnets, passed to Express as is
 *
 * @param {string | undefined} value
 * @returns {boolean | number | string}
 */
export function trustProxySetting(value) {
  const v = value?.trim();
  if (!v) return 'loopback';
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (/^\d+$/.test(v)) return Number(v);
  return v;
}

/**
 * Fills in what Vercel already tells us, so only DATABASE_URL has to be set by hand (see api/index.js).
 * Anything set in the project's environment variables wins.
 * @param {NodeJS.ProcessEnv} env  changed in place
 */
export function applyVercelDefaults(env) {
  env.DB_CLIENT ??= 'postgres';
  env.TRUST_PROXY ??= '1';
  // Each instance has its own pool, and Supabase's pooler allows only a few connections in total.
  env.DATABASE_POOL_MAX ??= '3';
  const host = env.VERCEL_ENV === 'production' ? env.VERCEL_PROJECT_PRODUCTION_URL : env.VERCEL_URL;
  if (host) env.APP_URL ??= `https://${host}`;
}

/**
 * Christmas Mode is free for every reader. CHRISTMAS_PAID=true locks it again until a purchase is verified; only
 * turn that on once a payment provider is connected (see account.js).
 */
export const christmasIsFree = () => process.env.CHRISTMAS_PAID !== 'true';

/**
 * Things that are fine on a laptop but wrong on a live server. The server prints them on start in production.
 * @param {NodeJS.ProcessEnv} env
 * @returns {string[]}
 */
export function productionProblems(env) {
  const problems = [];
  if ((env.DB_CLIENT ?? 'sqlite') !== 'postgres')
    problems.push(
      'DB_CLIENT is not "postgres". Hosts like Render wipe local files on every deploy and restart, so SQLite data will be lost.',
    );
  if (!env.APP_URL) problems.push('APP_URL is not set. Email links and Google sign-in will point at localhost.');
  else if (!env.APP_URL.startsWith('https://'))
    problems.push('APP_URL does not start with https://. Session cookies are Secure and only work over HTTPS.');
  if (!env.TRUST_PROXY)
    problems.push('TRUST_PROXY is not set. Behind a proxy (Render: TRUST_PROXY=1) every visitor shares one IP.');
  try {
    if (!mailProviderFromEnv(env))
      problems.push(
        'No email provider (RESEND_API_KEY or BREVO_API_KEY). Emails are only printed to the log, not sent.',
      );
  } catch (err) {
    problems.push(err instanceof Error ? err.message : String(err));
  }
  return problems;
}
