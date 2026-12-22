(() => {
  const SHORTS_STORAGE_KEY = 'shortsState';
  const STYLE_ID = 'focusblock-facebook-reels-style';

  const HIDE_REELS_CSS = `
    a[href="/reel"],
    a[href="/reel/"],
    a[href="/reels"],
    a[href="/reels/"],
    a[href^="/reel/"],
    a[href^="/reels/"],
    a[href^="/watch/reels"],
    a[href^="https://www.facebook.com/reel/"],
    a[href^="https://www.facebook.com/reels/"],
    a[aria-label="Reels"],
    a[aria-label="Reel"],
    [role="tab"][aria-label="Reels"],
    div[role="region"][aria-label*="Reels" i],
    div[aria-label="Reels" i]:not([role="main"]) {
      display: none !important;
    }
  `;

  let isBlockingActive = false;

  function extractReelId(href) {
    if (!href) return null;
    let parsed;
    try {
      parsed = new URL(href, window.location.origin);
    } catch {
      return null;
    }

    const match = parsed.pathname.match(/^\/reels?\/([^/?#]+)\/?$/);
    return match ? match[1] : null;
  }

  function isReelsFeedRoute() {
    const path = window.location.pathname;
    return (
      path === '/reel' ||
      path === '/reel/' ||
      path === '/reels' ||
      path === '/reels/' ||
      path === '/watch/reels' ||
      path === '/watch/reels/'
    );
  }

  function isEnabledFromState(rawState) {
    if (!rawState || typeof rawState !== 'object') return false;
    const enabled = typeof rawState.enabled === 'boolean' ? rawState.enabled : true;
    const items = rawState.items && typeof rawState.items === 'object' ? rawState.items : {};
    return enabled && Boolean(items['facebook-reels']);
  }

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = HIDE_REELS_CSS;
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

  function notifyIfReelsRoute() {
    if (!isBlockingActive) return;

    if (isReelsFeedRoute()) {
      chrome.runtime.sendMessage({ type: 'focusblock:facebook-reels-detected' }).catch(() => {});
      return;
    }

    const reelId = extractReelId(window.location.href);
    if (reelId) {
      window.location.replace(`/watch/?v=${encodeURIComponent(reelId)}`);
    }
  }

  function applyBlockingState(active) {
    isBlockingActive = active;
    if (active) {
      ensureStyle();
      notifyIfReelsRoute();
    } else {
      removeStyle();
    }
  }

  function patchHistoryMethod(methodName) {
    const original = history[methodName];
    if (typeof original !== 'function') return;
    history[methodName] = function patchedHistory(...args) {
      const result = original.apply(this, args);
      notifyIfReelsRoute();
      return result;
    };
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

  patchHistoryMethod('pushState');
  patchHistoryMethod('replaceState');
  window.addEventListener('popstate', notifyIfReelsRoute);
  window.addEventListener('hashchange', notifyIfReelsRoute);

  const observer = new MutationObserver(() => {
    if (!isBlockingActive) return;
    if (!document.getElementById(STYLE_ID)) {
      ensureStyle();
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: false,
  });

  syncFromStorage();
})();
