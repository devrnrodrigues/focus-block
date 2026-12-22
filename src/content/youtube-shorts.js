(() => {
  const SHORTS_STORAGE_KEY = 'shortsState';
  const STYLE_ID = 'focusblock-youtube-shorts-style';

  const HIDE_SHORTS_CSS = `
    ytd-rich-shelf-renderer[is-shorts],
    ytd-reel-shelf-renderer,
    ytm-reel-shelf-renderer,
    grid-shelf-view-model:has(a[href^="/shorts/"]),
    ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts]),
    ytd-rich-section-renderer:has(ytd-reel-shelf-renderer),
    ytd-rich-section-renderer:has(grid-shelf-view-model a[href^="/shorts/"]),
    ytd-rich-section-renderer:has(ytm-shorts-lockup-view-model),
    ytd-rich-section-renderer:has(ytm-shorts-lockup-view-model-v2),
    ytd-video-renderer:has(a[href^="/shorts/"]),
    ytd-grid-video-renderer:has(a[href^="/shorts/"]),
    ytd-compact-video-renderer:has(a[href^="/shorts/"]),
    ytd-rich-item-renderer:has(a[href^="/shorts/"]),
    ytd-rich-item-renderer:has(ytm-shorts-lockup-view-model),
    ytd-rich-item-renderer:has(ytm-shorts-lockup-view-model-v2),
    yt-lockup-view-model:has(a[href^="/shorts/"]),
    ytm-shorts-lockup-view-model,
    ytm-shorts-lockup-view-model-v2,
    ytd-reel-item-renderer,
    ytm-reel-item-renderer,
    ytd-guide-entry-renderer:has(a[title="Shorts"]),
    ytd-mini-guide-entry-renderer[aria-label="Shorts"],
    ytd-mini-guide-entry-renderer:has(a[title="Shorts"]),
    ytm-pivot-bar-item-renderer:has(.pivot-shorts),
    yt-tab-shape[tab-title="Shorts"],
    yt-chip-cloud-chip-renderer:has(yt-formatted-string[title="Shorts"]),
    a#endpoint[title="Shorts"] {
      display: none !important;
    }
  `;

  let isBlockingActive = false;

  function isShortsRoute() {
    const path = window.location.pathname;
    return path === '/shorts' || path.startsWith('/shorts/');
  }

  function isEnabledFromState(rawState) {
    if (!rawState || typeof rawState !== 'object') return false;
    const enabled = typeof rawState.enabled === 'boolean' ? rawState.enabled : true;
    const items = rawState.items && typeof rawState.items === 'object' ? rawState.items : {};
    return enabled && Boolean(items['youtube-shorts']);
  }

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = HIDE_SHORTS_CSS;
    const target = document.head || document.documentElement;
    if (target) {
      target.appendChild(style);
    }
  }

  function removeStyle() {
    const style = document.getElementById(STYLE_ID);
    if (style) {
      style.remove();
    }
  }

  function checkShortsRoute() {
    if (!isBlockingActive || !isShortsRoute()) return;
    chrome.runtime.sendMessage({ type: 'focusblock:youtube-shorts-detected' }).catch(() => {});
  }

  function applyBlockingState(active) {
    isBlockingActive = active;
    if (active) {
      ensureStyle();
      checkShortsRoute();
    } else {
      removeStyle();
    }
  }

  async function syncFromStorage() {
    try {
      const stored = await chrome.storage.local.get(SHORTS_STORAGE_KEY);
      applyBlockingState(isEnabledFromState(stored[SHORTS_STORAGE_KEY]));
    } catch {
      return;
    }
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local' || !(SHORTS_STORAGE_KEY in changes)) {
      return;
    }
    applyBlockingState(isEnabledFromState(changes[SHORTS_STORAGE_KEY].newValue));
  });

  window.addEventListener('yt-navigate-start', checkShortsRoute);
  window.addEventListener('yt-navigate-finish', () => {
    if (isBlockingActive) {
      ensureStyle();
      checkShortsRoute();
    }
  });
  window.addEventListener('popstate', checkShortsRoute);
  window.addEventListener('hashchange', checkShortsRoute);

  const observer = new MutationObserver(() => {
    if (!isBlockingActive) return;
    if (!document.getElementById(STYLE_ID)) {
      ensureStyle();
    }
    checkShortsRoute();
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: false,
  });

  syncFromStorage();
})();
