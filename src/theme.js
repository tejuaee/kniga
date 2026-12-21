// Themes: light (the regular design), dark (free) and christmas (paid; see christmas.css and dark.css).
// Which one is on comes from the server (user.theme; 'christmas' only once a purchase is verified there).
// localStorage only remembers the last answer so a reload doesn't flash the light design first;
// /auth/me then decides, and a stale or edited value is replaced.

const KEY = 'kniga-theme';
const FONTS_ID = 'kniga-christmas-fonts';
const FONTS_URL =
  'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,300..800&display=swap';

/** @typedef {'light' | 'dark' | 'christmas'} Theme */

/** Loads the display font Christmas Mode and its preview use (once). */
export function loadChristmasFonts() {
  if (document.getElementById(FONTS_ID)) return;
  const link = document.createElement('link');
  link.id = FONTS_ID;
  link.rel = 'stylesheet';
  link.href = FONTS_URL;
  document.head.appendChild(link);
}

/** @param {string | null | undefined} theme */
function set(theme) {
  const root = document.documentElement;
  if (theme === 'dark' || theme === 'christmas') {
    if (theme === 'christmas') loadChristmasFonts();
    root.dataset.theme = theme;
  } else {
    delete root.dataset.theme;
  }
}

/** @param {Theme} theme */
export function applyTheme(theme) {
  set(theme);
  try {
    if (theme === 'light') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {
    // storage blocked: the theme still follows the account, it may just flash on reload
  }
}

/** Before the first render: reuse the last answer from the server. */
export function restoreTheme() {
  try {
    set(localStorage.getItem(KEY));
  } catch {
    // ignore
  }
}
