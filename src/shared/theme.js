export const THEME_STORAGE_KEY = 'theme';

function normalizeTheme(rawTheme) {
  return rawTheme === 'dark' ? 'dark' : 'light';
}

export function applyThemeToDocument(theme) {
  document.documentElement.classList.toggle('dark', normalizeTheme(theme) === 'dark');
}

export async function loadTheme() {
  const stored = await chrome.storage.local.get(THEME_STORAGE_KEY);
  return normalizeTheme(stored[THEME_STORAGE_KEY]);
}

export async function saveTheme(theme) {
  const normalized = normalizeTheme(theme);
  await chrome.storage.local.set({
    [THEME_STORAGE_KEY]: normalized,
  });
  return normalized;
}
