(() => {
  const SHORTS_STORAGE_KEY = 'shortsState';
  const STYLE_ID = 'focusblock-instagram-reels-style';
  const EXPLORE_ATTR = 'data-focusblock-ig-explore';

  const HIDE_REELS_CSS = `
    a[href="/reels/"],
    a[href="/reels"],
    a[role="tab"][href$="/reels/"],
    a[role="tab"][href$="/reels"],
    html[${EXPLORE_ATTR}="true"] main a[href^="/reel/"] {
      display: none !important;
    }
  `;

  let isBlockingActive = false;

  function extractReelShortcode(href) {
    if (!href) return null;
    let parsed;
    try {
      parsed = new URL(href, window.location.origin);
    } catch {
      return null;
    }

    const match = parsed.pathname.match(/\/reels?\/([^/?#]+)/);
    return match ? match[1] : null;
  }

  function findCommentTrigger(article, shortcode) {
    if (!article) return null;

    const commentIcon = article.querySelector(
      'svg[aria-label="Comentar"], svg[aria-label="Comment"]',
    );
    if (commentIcon) {
      const trigger = commentIcon.closest('button, [role="button"], a');
      if (trigger) return trigger;
    }

    if (shortcode) {
      const postLink = article.querySelector(`a[href*="/p/${shortcode}"]`);
      if (postLink) return postLink;
    }

    return null;
  }

  function handleReelLinkClick(event) {
    if (!isBlockingActive || !event.isTrusted) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }

    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const link = target.closest('a[href*="/reel/"], a[href*="/reels/"]');
    if (!link) return;

    const shortcode = extractReelShortcode(link.getAttribute('href'));
    if (!shortcode) return;

    event.preventDefault();
    event.stopPropagation();

    const article = target.closest('article') || link.closest('article');
    const commentTrigger = findCommentTrigger(article, shortcode);

    if (commentTrigger) {
      commentTrigger.click();
      return;
    }

    window.location.assign(`/p/${shortcode}/`);
  }

  function isReelsFeedRoute() {
    const path = window.location.pathname;
    return path === '/reels' || path === '/reels/';
  }

  function updateExploreAttr() {
    const isExplore = window.location.pathname.startsWith('/explore');
    if (isBlockingActive && isExplore) {
      document.documentElement.setAttribute(EXPLORE_ATTR, 'true');
    } else {
      document.documentElement.removeAttribute(EXPLORE_ATTR);
    }
  }

  function isEnabledFromState(rawState) {
    if (!rawState || typeof rawState !== 'object') return false;
    const enabled = typeof rawState.enabled === 'boolean' ? rawState.enabled : true;
    const items = rawState.items && typeof rawState.items === 'object' ? rawState.items : {};
    return enabled && Boolean(items['instagram-reels']);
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
      chrome.runtime.sendMessage({ type: 'focusblock:instagram-reels-detected' }).catch(() => {});
      return;
    }

    const shortcode = extractReelShortcode(window.location.href);
    if (shortcode) {
      window.location.replace(`/p/${shortcode}/`);
    }
  }

  function handleNavigation() {
    updateExploreAttr();
    notifyIfReelsRoute();
  }

  function applyBlockingState(active) {
    isBlockingActive = active;
    if (active) {
      ensureStyle();
      handleNavigation();
    } else {
      removeStyle();
      document.documentElement.removeAttribute(EXPLORE_ATTR);
    }
  }

  function patchHistoryMethod(methodName) {
    const original = history[methodName];
    if (typeof original !== 'function') return;
    history[methodName] = function patchedHistory(...args) {
      const result = original.apply(this, args);
      handleNavigation();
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
  document.addEventListener('click', handleReelLinkClick, true);
  window.addEventListener('popstate', handleNavigation);
  window.addEventListener('hashchange', handleNavigation);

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
