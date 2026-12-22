import './popup.css';
import {
  createIcons,
  ShieldCheck,
  Plus,
  Trash2,
  Sun,
  Moon,
} from 'lucide';
import {
  parseAndValidateDomain,
  loadCustomSitesState,
  saveCustomSitesState,
} from '../shared/custom-sites.js';
import {
  loadShortsState,
  saveShortsState,
} from '../shared/shorts-settings.js';

const iconMap = {
  ShieldCheck,
  Plus,
  Trash2,
  Sun,
  Moon,
};

const state = {
  theme: 'light',
  sitesEnabled: true,
  sites: [],
  shortsEnabled: true,
  shorts: [
    { id: 'youtube-shorts', label: 'YouTube Shorts', blocked: false },
    { id: 'instagram-reels', label: 'Instagram Reels', blocked: false },
    { id: 'facebook-reels', label: 'Facebook Reels', blocked: false },
  ],
};

const root = document.documentElement;
const themeToggle = document.getElementById('theme-toggle');
const themeIcon = document.getElementById('theme-icon');
const globalStatus = document.getElementById('global-status');
const sitesSummary = document.getElementById('sites-summary');
const sitesMasterToggle = document.getElementById('sites-master-toggle');
const sitesList = document.getElementById('sites-list');
const addSiteForm = document.getElementById('add-site-form');
const siteInput = document.getElementById('site-input');
const siteError = document.getElementById('site-error');
const shortsSummary = document.getElementById('shorts-summary');
const shortsMasterToggle = document.getElementById('shorts-master-toggle');
const shortsList = document.getElementById('shorts-list');

function refreshIcons() {
  createIcons({ icons: iconMap });
}

function applyTheme() {
  const isDark = state.theme === 'dark';
  root.classList.toggle('dark', isDark);
  themeIcon.setAttribute('data-lucide', isDark ? 'sun' : 'moon');
  themeToggle.setAttribute(
    'aria-label',
    isDark ? 'Alternar para modo claro' : 'Alternar para modo escuro',
  );
  refreshIcons();
}

function setToggleVisual(button, enabled, isMaster = false) {
  button.setAttribute('aria-checked', String(enabled));
  button.classList.toggle('bg-emerald-600', enabled);
  button.classList.toggle('dark:bg-emerald-500', enabled);
  button.classList.toggle('bg-zinc-200', !enabled);
  button.classList.toggle('dark:bg-zinc-700', !enabled);
  const thumb = button.querySelector('.toggle-thumb');
  if (thumb) {
    const activeOffset = isMaster ? 'translate-x-[18px]' : 'translate-x-[17px]';
    thumb.classList.toggle(activeOffset, enabled);
    thumb.classList.toggle('translate-x-[3px]', !enabled);
  }
}

function updateStatusDot(dot, isBlocked) {
  dot.classList.toggle('bg-emerald-500', isBlocked);
  dot.classList.toggle('bg-zinc-300', !isBlocked);
  dot.classList.toggle('dark:bg-zinc-600', !isBlocked);
}

function updateStatusLabel(label, isBlocked) {
  label.textContent = isBlocked ? 'Bloqueado' : 'Desbloqueado';
  label.classList.toggle('text-emerald-700', isBlocked);
  label.classList.toggle('dark:text-emerald-400', isBlocked);
  label.classList.toggle('text-zinc-400', !isBlocked);
  label.classList.toggle('dark:text-zinc-500', !isBlocked);
}

function createSwitch(label, onToggle) {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('role', 'switch');
  button.setAttribute('aria-label', label);
  button.className =
    'item-switch relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500';

  const thumb = document.createElement('span');
  thumb.className =
    'toggle-thumb inline-block h-3 w-3 rounded-full bg-white shadow-sm transition-transform duration-200 ease-in-out';

  button.appendChild(thumb);
  button.addEventListener('click', onToggle);
  return button;
}

function createRow(id, text, ariaLabel, onToggle, onRemove = null) {
  const item = document.createElement('li');
  item.dataset.id = String(id);
  item.className = 'flex items-center justify-between gap-2 py-2';

  const info = document.createElement('div');
  info.className = 'flex items-center gap-2 min-w-0';

  const dot = document.createElement('span');
  dot.className = 'item-dot h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-200';

  const name = document.createElement('span');
  name.className = 'truncate text-xs text-zinc-800 dark:text-zinc-200';
  name.textContent = text;

  info.append(dot, name);

  const actions = document.createElement('div');
  actions.className = 'flex items-center gap-2.5 shrink-0';

  const statusLabel = document.createElement('span');
  statusLabel.className = 'item-status text-[10px] font-medium transition-colors duration-200';

  const toggle = createSwitch(ariaLabel, onToggle);

  actions.append(statusLabel, toggle);

  if (onRemove) {
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.setAttribute('aria-label', `Remover ${text}`);
    removeBtn.className =
      'inline-flex h-5 w-5 items-center justify-center rounded text-zinc-400 transition hover:text-rose-600 cursor-pointer dark:text-zinc-500 dark:hover:text-rose-400';
    const trashIcon = document.createElement('i');
    trashIcon.setAttribute('data-lucide', 'trash-2');
    trashIcon.className = 'h-3.5 w-3.5';
    removeBtn.appendChild(trashIcon);
    removeBtn.addEventListener('click', onRemove);
    actions.appendChild(removeBtn);
  }

  item.append(info, actions);
  return item;
}

function updateRowState(row, isBlocked) {
  const dot = row.querySelector('.item-dot');
  const statusLabel = row.querySelector('.item-status');
  const toggle = row.querySelector('.item-switch');
  if (dot) updateStatusDot(dot, isBlocked);
  if (statusLabel) updateStatusLabel(statusLabel, isBlocked);
  if (toggle) setToggleVisual(toggle, isBlocked);
}

function showSiteError(message) {
  if (!message) {
    siteError.textContent = '';
    siteError.classList.add('hidden');
    return;
  }
  siteError.textContent = message;
  siteError.classList.remove('hidden');
}

async function persistCustomSites() {
  try {
    await saveCustomSitesState({
      enabled: state.sitesEnabled,
      sites: state.sites,
    });
  } catch {
    showSiteError('Não foi possível salvar as alterações.');
  }
}

async function persistShorts() {
  const items = {};
  for (const item of state.shorts) {
    items[item.id] = item.blocked;
  }
  await saveShortsState({
    enabled: state.shortsEnabled,
    items,
  });
}

function renderGlobalStatus() {
  const activeSites = state.sitesEnabled ? state.sites.filter((item) => item.blocked).length : 0;
  const activeShorts = state.shortsEnabled ? state.shorts.filter((item) => item.blocked).length : 0;
  const totalActive = activeSites + activeShorts;

  globalStatus.className =
    totalActive > 0
      ? 'inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 transition-colors duration-200 dark:text-emerald-400'
      : 'inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-400 transition-colors duration-200 dark:text-zinc-500';

  let dot = globalStatus.querySelector('.global-dot');
  let text = globalStatus.querySelector('.global-text');
  if (!dot || !text) {
    globalStatus.innerHTML = '';
    dot = document.createElement('span');
    dot.className = 'global-dot h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-200';
    text = document.createElement('span');
    text.className = 'global-text';
    globalStatus.append(dot, text);
  }

  updateStatusDot(dot, totalActive > 0);
  text.textContent = totalActive > 0 ? `${totalActive} bloqueado${totalActive > 1 ? 's' : ''}` : 'Desbloqueado';
}

function syncSitesList() {
  if (state.sites.length === 0) {
    sitesList.innerHTML = '';
    const empty = document.createElement('li');
    empty.className = 'py-3 text-center text-xs text-zinc-400 dark:text-zinc-500';
    empty.textContent = 'Nenhum site na lista.';
    sitesList.appendChild(empty);
    return;
  }

  const existingIds = new Set(state.sites.map((site) => String(site.id)));
  const emptyItem = sitesList.querySelector('li:not([data-id])');
  if (emptyItem) emptyItem.remove();

  for (const child of Array.from(sitesList.children)) {
    if (!existingIds.has(child.dataset.id)) {
      child.remove();
    }
  }

  let addedIcons = false;
  state.sites.forEach((site, index) => {
    let row = sitesList.querySelector(`li[data-id="${CSS.escape(site.id)}"]`);
    if (!row) {
      row = createRow(
        site.id,
        site.domain,
        `Alternar bloqueio de ${site.domain}`,
        async () => {
          if (!state.sitesEnabled) {
            state.sitesEnabled = true;
            site.blocked = true;
          } else {
            site.blocked = !site.blocked;
          }
          updateUI();
          await persistCustomSites();
        },
        async () => {
          state.sites = state.sites.filter((entry) => entry.id !== site.id);
          updateUI();
          await persistCustomSites();
        },
      );
      const refNode = sitesList.children[index] || null;
      sitesList.insertBefore(row, refNode);
      addedIcons = true;
    }
    updateRowState(row, state.sitesEnabled && site.blocked);
  });

  if (addedIcons) refreshIcons();
}

function syncShortsList() {
  state.shorts.forEach((shortItem) => {
    let row = shortsList.querySelector(`li[data-id="${shortItem.id}"]`);
    if (!row) {
      row = createRow(shortItem.id, shortItem.label, `Alternar bloqueio de ${shortItem.label}`, async () => {
        if (!state.shortsEnabled) {
          state.shortsEnabled = true;
          shortItem.blocked = true;
        } else {
          shortItem.blocked = !shortItem.blocked;
        }
        updateUI();
        await persistShorts();
      });
      shortsList.appendChild(row);
    }
    updateRowState(row, state.shortsEnabled && shortItem.blocked);
  });
}

function updateUI() {
  renderGlobalStatus();

  setToggleVisual(sitesMasterToggle, state.sitesEnabled, true);
  sitesList.classList.toggle('opacity-45', !state.sitesEnabled);
  const blockedSites = state.sites.filter((site) => site.blocked).length;
  sitesSummary.textContent = state.sitesEnabled
    ? `${blockedSites} de ${state.sites.length} bloqueado${blockedSites !== 1 ? 's' : ''}`
    : 'Desativado';
  syncSitesList();

  setToggleVisual(shortsMasterToggle, state.shortsEnabled, true);
  shortsList.classList.toggle('opacity-45', !state.shortsEnabled);
  const blockedShorts = state.shorts.filter((item) => item.blocked).length;
  shortsSummary.textContent = state.shortsEnabled
    ? `${blockedShorts} de ${state.shorts.length} bloqueado${blockedShorts !== 1 ? 's' : ''}`
    : 'Desativado';
  syncShortsList();
}

themeToggle.addEventListener('click', () => {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  applyTheme();
});

sitesMasterToggle.addEventListener('click', async () => {
  state.sitesEnabled = !state.sitesEnabled;
  updateUI();
  await persistCustomSites();
});

shortsMasterToggle.addEventListener('click', async () => {
  state.shortsEnabled = !state.shortsEnabled;
  updateUI();
  await persistShorts();
});

addSiteForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const result = parseAndValidateDomain(siteInput.value);

  if (!result.valid) {
    showSiteError(result.error);
    return;
  }

  if (state.sites.some((site) => site.domain === result.domain)) {
    showSiteError('Esse site já está na lista.');
    return;
  }

  state.sites.unshift({
    id: crypto.randomUUID(),
    domain: result.domain,
    blocked: true,
  });

  if (!state.sitesEnabled) {
    state.sitesEnabled = true;
  }

  siteInput.value = '';
  showSiteError('');
  updateUI();
  await persistCustomSites();
});

siteInput.addEventListener('input', () => {
  if (!siteError.classList.contains('hidden')) {
    showSiteError('');
  }
});

async function init() {
  applyTheme();
  const [savedCustom, savedShorts] = await Promise.all([
    loadCustomSitesState(),
    loadShortsState(),
  ]);
  state.sitesEnabled = savedCustom.enabled;
  state.sites = savedCustom.sites;
  state.shortsEnabled = savedShorts.enabled;
  state.shorts = state.shorts.map((item) => ({
    ...item,
    blocked: Boolean(savedShorts.items[item.id]),
  }));
  updateUI();
}

init();
