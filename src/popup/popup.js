import './popup.css';
import {
  createIcons,
  ShieldCheck,
  Plus,
  Trash2,
  Sun,
  Moon,
  ChevronDown,
  Play,
  Pause,
  RotateCcw,
  Square,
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
import {
  applyThemeToDocument,
  loadTheme,
  saveTheme,
} from '../shared/theme.js';
import {
  DEFAULT_DURATION_SECONDS,
  TIMER_STORAGE_KEY,
  formatDuration,
  getOvertimeSeconds,
  getRemainingSeconds,
  loadTimerState,
  normalizeTimerState,
  saveTimerState,
} from '../shared/timer.js';

const iconMap = {
  ShieldCheck,
  Plus,
  Trash2,
  Sun,
  Moon,
  ChevronDown,
  Play,
  Pause,
  RotateCcw,
  Square,
};

const MAX_VISIBLE_SITES = 8;

let timerIntervalId = null;

const state = {
  theme: 'light',
  sitesEnabled: true,
  sitesExpanded: false,
  sites: [],
  shortsEnabled: true,
  shortsOpen: false,
  shorts: [
    { id: 'youtube-shorts', label: 'YouTube Shorts', blocked: false },
    { id: 'instagram-reels', label: 'Instagram Reels', blocked: false },
    { id: 'facebook-reels', label: 'Facebook Reels', blocked: false },
  ],
  timer: {
    durationSeconds: DEFAULT_DURATION_SECONDS,
    remainingSeconds: DEFAULT_DURATION_SECONDS,
    running: false,
    endTime: null,
    finished: false,
    ringing: false,
    overtimeStartTime: null,
  },
};

const themeToggle = document.getElementById('theme-toggle');
const themeIcon = document.getElementById('theme-icon');
const sitesSummary = document.getElementById('sites-summary');
const sitesMasterToggle = document.getElementById('sites-master-toggle');
const sitesList = document.getElementById('sites-list');
const sitesToggleMore = document.getElementById('sites-toggle-more');
const sitesToggleMoreLabel = document.getElementById('sites-toggle-more-label');
const sitesToggleMoreChevron = document.getElementById('sites-toggle-more-chevron');
const addSiteForm = document.getElementById('add-site-form');
const siteInput = document.getElementById('site-input');
const siteError = document.getElementById('site-error');
const shortsDropdownToggle = document.getElementById('shorts-dropdown-toggle');
const shortsPanel = document.getElementById('shorts-panel');
const shortsMasterToggle = document.getElementById('shorts-master-toggle');
const shortsList = document.getElementById('shorts-list');
const timerPresetButtons = document.querySelectorAll('[data-timer-preset]');
const timerMinutesInput = document.getElementById('timer-minutes-input');
const timerDisplay = document.getElementById('timer-display');
const timerFinishedLabel = document.getElementById('timer-finished-label');
const timerOvertimeDisplay = document.getElementById('timer-overtime-display');
const timerStop = document.getElementById('timer-stop');
const timerToggle = document.getElementById('timer-toggle');
const timerReset = document.getElementById('timer-reset');

function refreshIcons() {
  createIcons({ icons: iconMap });
}

function applyTheme() {
  const isDark = state.theme === 'dark';
  applyThemeToDocument(state.theme);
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

function updateSitesToggleMore() {
  const hiddenCount = state.sites.length - MAX_VISIBLE_SITES;
  const hasMore = hiddenCount > 0;
  if (!hasMore) {
    state.sitesExpanded = false;
  }

  sitesList.classList.toggle('max-h-[296px]', !state.sitesExpanded);
  sitesList.classList.toggle('max-h-[420px]', state.sitesExpanded);

  const isScrolledDown = sitesList.scrollTop > 4;
  const showButton = hasMore && (state.sitesExpanded || !isScrolledDown);

  sitesToggleMore.classList.toggle('hidden', !showButton);
  sitesToggleMore.classList.toggle('inline-flex', showButton);
  sitesToggleMore.setAttribute('aria-expanded', String(state.sitesExpanded));

  if (hasMore) {
    const label = hiddenCount === 1 ? 'item' : 'itens';
    sitesToggleMoreLabel.textContent = state.sitesExpanded
      ? 'Ver menos'
      : `Ver mais (${hiddenCount} ${label})`;
    sitesToggleMoreChevron.classList.toggle('rotate-180', state.sitesExpanded);
  }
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

function renderTimer() {
  const remaining = getRemainingSeconds(state.timer);
  const isRinging = Boolean(state.timer.ringing);
  timerDisplay.textContent = formatDuration(remaining);
  timerDisplay.classList.toggle('text-emerald-600', state.timer.running);
  timerDisplay.classList.toggle('dark:text-emerald-400', state.timer.running);
  timerDisplay.classList.toggle('text-rose-600', isRinging);
  timerDisplay.classList.toggle('dark:text-rose-400', isRinging);
  timerDisplay.classList.toggle('animate-pulse', isRinging);
  timerDisplay.classList.toggle('text-zinc-900', !state.timer.running && !isRinging);
  timerDisplay.classList.toggle('dark:text-zinc-100', !state.timer.running && !isRinging);
  timerFinishedLabel.classList.toggle('hidden', !state.timer.finished);

  const showOvertime = Boolean(state.timer.finished && state.timer.overtimeStartTime);
  timerOvertimeDisplay.classList.toggle('hidden', !showOvertime);
  if (showOvertime) {
    timerOvertimeDisplay.textContent = `+${formatDuration(getOvertimeSeconds(state.timer))}`;
  }

  timerStop.classList.toggle('hidden', !isRinging);
  timerStop.classList.toggle('inline-flex', isRinging);
  timerToggle.classList.toggle('hidden', isRinging);
  timerToggle.classList.toggle('inline-flex', !isRinging);

  const minutes = Math.max(1, Math.round(state.timer.durationSeconds / 60));
  if (document.activeElement !== timerMinutesInput) {
    timerMinutesInput.value = String(minutes);
  }
  timerMinutesInput.disabled = state.timer.running;
  timerMinutesInput.classList.toggle('opacity-50', state.timer.running);

  timerToggle.setAttribute('aria-label', state.timer.running ? 'Pausar timer' : 'Iniciar timer');
  const toggleIcon = document.getElementById('timer-toggle-icon');
  if (toggleIcon) {
    toggleIcon.setAttribute('data-lucide', state.timer.running ? 'pause' : 'play');
    refreshIcons();
  }
}

function stopTimerInterval() {
  if (timerIntervalId !== null) {
    clearInterval(timerIntervalId);
    timerIntervalId = null;
  }
}

function syncTimerInterval() {
  stopTimerInterval();
  if (state.timer.running) {
    timerIntervalId = setInterval(() => {
      const remaining = getRemainingSeconds(state.timer);
      timerDisplay.textContent = formatDuration(remaining);
      if (remaining <= 0) {
        stopTimerInterval();
        chrome.runtime.sendMessage({ type: 'focusblock:complete-timer-requested' }).catch(() => {});
      }
    }, 500);
    return;
  }

  if (state.timer.finished && state.timer.overtimeStartTime) {
    timerIntervalId = setInterval(() => {
      timerOvertimeDisplay.textContent = `+${formatDuration(getOvertimeSeconds(state.timer))}`;
    }, 500);
  }
}

async function setTimerDuration(seconds) {
  const durationSeconds = Math.min(720 * 60, Math.max(60, Math.round(seconds)));
  state.timer = {
    durationSeconds,
    remainingSeconds: durationSeconds,
    running: false,
    endTime: null,
    finished: false,
    ringing: false,
    overtimeStartTime: null,
  };
  syncTimerInterval();
  renderTimer();
  await saveTimerState(state.timer);
}

function updateUI() {
  setToggleVisual(sitesMasterToggle, state.sitesEnabled, true);
  sitesList.classList.toggle('opacity-45', !state.sitesEnabled);
  const blockedSites = state.sites.filter((site) => site.blocked).length;
  sitesSummary.textContent = state.sitesEnabled
    ? `${blockedSites} de ${state.sites.length} bloqueado${blockedSites !== 1 ? 's' : ''}`
    : 'Desativado';
  updateSitesToggleMore();
  syncSitesList();

  setToggleVisual(shortsMasterToggle, state.shortsEnabled, true);
  shortsList.classList.toggle('opacity-45', !state.shortsEnabled);
  shortsPanel.classList.toggle('grid-rows-[1fr]', state.shortsOpen);
  shortsPanel.classList.toggle('grid-rows-[0fr]', !state.shortsOpen);
  shortsPanel.classList.toggle('opacity-100', state.shortsOpen);
  shortsPanel.classList.toggle('opacity-0', !state.shortsOpen);
  shortsPanel.setAttribute('aria-hidden', String(!state.shortsOpen));
  shortsDropdownToggle.setAttribute('aria-expanded', String(state.shortsOpen));
  const shortsChevron = document.getElementById('shorts-chevron');
  if (shortsChevron) {
    shortsChevron.classList.toggle('rotate-180', state.shortsOpen);
  }
  syncShortsList();
  renderTimer();
}

themeToggle.addEventListener('click', async () => {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  applyTheme();
  await saveTheme(state.theme);
});

sitesMasterToggle.addEventListener('click', async () => {
  state.sitesEnabled = !state.sitesEnabled;
  updateUI();
  await persistCustomSites();
});

sitesToggleMore.addEventListener('click', () => {
  state.sitesExpanded = !state.sitesExpanded;
  if (!state.sitesExpanded) {
    sitesList.scrollTop = 0;
  }
  updateUI();
});

sitesList.addEventListener('scroll', () => {
  updateSitesToggleMore();
});

shortsDropdownToggle.addEventListener('click', () => {
  state.shortsOpen = !state.shortsOpen;
  updateUI();
});

shortsMasterToggle.addEventListener('click', async () => {
  const nextEnabled = !state.shortsEnabled;
  state.shortsEnabled = nextEnabled;
  state.shorts.forEach((item) => {
    item.blocked = nextEnabled;
  });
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

timerPresetButtons.forEach((button) => {
  button.addEventListener('click', async () => {
    const minutes = Number.parseInt(button.dataset.timerPreset, 10);
    if (!Number.isFinite(minutes)) return;
    await setTimerDuration(minutes * 60);
  });
});

timerMinutesInput.addEventListener('change', async () => {
  const parsed = Number.parseInt(timerMinutesInput.value, 10);
  if (!Number.isFinite(parsed)) {
    renderTimer();
    return;
  }
  const clamped = Math.min(720, Math.max(1, parsed));
  await setTimerDuration(clamped * 60);
});

async function stopTimerAlarm() {
  chrome.runtime.sendMessage({ type: 'focusblock:stop-timer-sound' }).catch(() => {});
  chrome.runtime.sendMessage({ type: 'focusblock:stop-timer-requested' }).catch(() => {});
  await setTimerDuration(state.timer.durationSeconds);
}

timerStop.addEventListener('click', async () => {
  await stopTimerAlarm();
});

timerToggle.addEventListener('click', async () => {
  if (state.timer.running) {
    const remainingSeconds = getRemainingSeconds(state.timer);
    state.timer = {
      ...state.timer,
      remainingSeconds,
      running: false,
      endTime: null,
      finished: false,
      ringing: false,
      overtimeStartTime: null,
    };
  } else {
    const baseSeconds =
      getRemainingSeconds(state.timer) > 0
        ? getRemainingSeconds(state.timer)
        : state.timer.durationSeconds;
    state.timer = {
      ...state.timer,
      remainingSeconds: baseSeconds,
      running: true,
      endTime: Date.now() + baseSeconds * 1000,
      finished: false,
      ringing: false,
      overtimeStartTime: null,
    };
  }

  syncTimerInterval();
  renderTimer();
  await saveTimerState(state.timer);
});

timerReset.addEventListener('click', async () => {
  await stopTimerAlarm();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local' || !(TIMER_STORAGE_KEY in changes)) return;
  state.timer = normalizeTimerState(changes[TIMER_STORAGE_KEY].newValue);
  syncTimerInterval();
  renderTimer();
});

async function init() {
  const [savedTheme, savedCustom, savedShorts, savedTimer] = await Promise.all([
    loadTheme(),
    loadCustomSitesState(),
    loadShortsState(),
    loadTimerState(),
  ]);
  state.theme = savedTheme;
  applyTheme();
  state.sitesEnabled = savedCustom.enabled;
  state.sites = savedCustom.sites;
  state.shortsEnabled = savedShorts.enabled;
  state.shorts = state.shorts.map((item) => ({
    ...item,
    blocked: Boolean(savedShorts.items[item.id]),
  }));
  state.timer = savedTimer;
  syncTimerInterval();
  updateUI();
}

init();
