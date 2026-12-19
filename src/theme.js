const THEME_KEY = 'tageszeichen-theme';
const LIGHT_BG = '#f6f7f3';
const DARK_BG = '#141a17';

function systemPrefersDark() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function storedTheme() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

export function currentTheme() {
  return storedTheme() || (systemPrefersDark() ? 'dark' : 'light');
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? DARK_BG : LIGHT_BG);
}

function updateToggle(button, theme) {
  const isDark = theme === 'dark';
  button.textContent = isDark ? '☀️' : '🌙';
  button.setAttribute('aria-label', isDark ? 'Helles Design aktivieren' : 'Dunkles Design aktivieren');
  button.title = isDark ? 'Helles Design aktivieren' : 'Dunkles Design aktivieren';
}

export function initTheme() {
  const button = document.querySelector('#theme-toggle');
  let theme = currentTheme();
  applyTheme(theme);
  if (!button) return;
  updateToggle(button, theme);

  button.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch { /* Speicher nicht verfügbar – Theme gilt nur für diese Sitzung */ }
    applyTheme(next);
    updateToggle(button, next);
  });

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (storedTheme()) return;
    theme = currentTheme();
    applyTheme(theme);
    updateToggle(button, theme);
  });
}