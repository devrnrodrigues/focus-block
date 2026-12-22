import {
  CUSTOM_SITES_STORAGE_KEY,
  findBlockedDomainForUrl,
  loadCustomSitesState,
  saveCustomSitesState,
  syncCustomSiteRules,
} from '../shared/custom-sites.js';
import {
  SHORTS_STORAGE_KEY,
  isYouTubeShortsBlocked,
  isYouTubeShortsUrl,
  isInstagramReelsBlocked,
  isInstagramReelsUrl,
  isFacebookReelsBlocked,
  isFacebookReelsUrl,
  extractInstagramReelShortcode,
  extractFacebookReelId,
  loadShortsState,
  saveShortsState,
  syncShortsRules,
} from '../shared/shorts-settings.js';

let cachedCustomState = { enabled: true, sites: [] };
let cachedShortsState = {
  enabled: true,
  items: {
    'youtube-shorts': false,
    'instagram-reels': false,
    'facebook-reels': false,
  },
};
let syncQueue = Promise.resolve();

function getBlockedBaseUrl() {
  return chrome.runtime.getURL('blocked/blocked.html');
}

function getBlockedPageUrl(label, originalUrl = '') {
  const params = new URLSearchParams({ site: label });
  if (originalUrl) {
    params.set('url', originalUrl);
  }
  return `${getBlockedBaseUrl()}?${params.toString()}`;
}

async function redirectTab(tabId, label, originalUrl = '') {
  try {
    await chrome.tabs.update(tabId, { url: getBlockedPageUrl(label, originalUrl) });
  } catch {
    return;
  }
}

async function redirectTabIfBlocked(tabId, url) {
  const blockedDomain = findBlockedDomainForUrl(url, cachedCustomState);
  if (blockedDomain) {
    await redirectTab(tabId, blockedDomain, url);
    return;
  }

  if (isYouTubeShortsBlocked(cachedShortsState) && isYouTubeShortsUrl(url)) {
    await redirectTab(tabId, 'YouTube Shorts', url);
    return;
  }

  if (isInstagramReelsBlocked(cachedShortsState)) {
    if (isInstagramReelsUrl(url)) {
      await redirectTab(tabId, 'Instagram Reels', url);
      return;
    }

    const shortcode = extractInstagramReelShortcode(url);
    if (shortcode) {
      try {
        await chrome.tabs.update(tabId, { url: `https://www.instagram.com/p/${shortcode}/` });
      } catch {
        return;
      }
      return;
    }
  }

  if (isFacebookReelsBlocked(cachedShortsState)) {
    if (isFacebookReelsUrl(url)) {
      await redirectTab(tabId, 'Facebook Reels', url);
      return;
    }

    const reelId = extractFacebookReelId(url);
    if (reelId) {
      try {
        await chrome.tabs.update(tabId, {
          url: `https://www.facebook.com/watch/?v=${encodeURIComponent(reelId)}`,
        });
      } catch {
        return;
      }
    }
  }
}

async function enforceOpenTabs() {
  const hasCustom = cachedCustomState.enabled && cachedCustomState.sites.some((site) => site.blocked);
  const hasShorts =
    isYouTubeShortsBlocked(cachedShortsState) ||
    isInstagramReelsBlocked(cachedShortsState) ||
    isFacebookReelsBlocked(cachedShortsState);
  if (!hasCustom && !hasShorts) return;

  const tabs = await chrome.tabs.query({});
  await Promise.all(
    tabs.map((tab) => {
      if (typeof tab.id !== 'number' || !tab.url) return Promise.resolve();
      return redirectTabIfBlocked(tab.id, tab.url);
    }),
  );
}

async function restoreUnblockedCustomTabs(previousState, nextState) {
  const blockedBaseUrl = getBlockedBaseUrl();
  const tabs = await chrome.tabs.query({});

  await Promise.all(
    tabs.map(async (tab) => {
      if (typeof tab.id !== 'number' || !tab.url) return;

      if (tab.url.startsWith(blockedBaseUrl)) {
        let parsed;
        try {
          parsed = new URL(tab.url);
        } catch {
          return;
        }
        const site = parsed.searchParams.get('site');
        if (
          !site ||
          site === 'YouTube Shorts' ||
          site === 'Instagram Reels' ||
          site === 'Facebook Reels'
        ) {
          return;
        }

        const savedUrl = parsed.searchParams.get('url');
        const targetUrl =
          savedUrl && /^https?:\/\//i.test(savedUrl) ? savedUrl : `https://${site}`;

        if (!findBlockedDomainForUrl(targetUrl, nextState)) {
          try {
            await chrome.tabs.update(tab.id, { url: targetUrl });
          } catch {
            return;
          }
        }
        return;
      }

      const wasBlocked = Boolean(findBlockedDomainForUrl(tab.url, previousState));
      const isNowBlocked = Boolean(findBlockedDomainForUrl(tab.url, nextState));
      if (wasBlocked && !isNowBlocked) {
        try {
          await chrome.tabs.reload(tab.id);
        } catch {
          return;
        }
      }
    }),
  );
}

function enqueueSync(task) {
  syncQueue = syncQueue
    .then(task)
    .catch((error) => {
      console.error('Erro ao atualizar regras do FocusBlock:', error);
    });
  return syncQueue;
}

function syncCustom(nextState, previousState = null) {
  return enqueueSync(async () => {
    const prev = previousState ?? cachedCustomState;
    cachedCustomState = await syncCustomSiteRules(nextState);
    await enforceOpenTabs();
    await restoreUnblockedCustomTabs(prev, cachedCustomState);
  });
}

function syncShorts(nextState) {
  return enqueueSync(async () => {
    cachedShortsState = await syncShortsRules(nextState);
    await enforceOpenTabs();
  });
}

async function syncAll() {
  return enqueueSync(async () => {
    cachedCustomState = await syncCustomSiteRules();
    cachedShortsState = await syncShortsRules();
    await enforceOpenTabs();
  });
}

chrome.runtime.onInstalled.addListener(async () => {
  const customState = await loadCustomSitesState();
  await saveCustomSitesState(customState);
  const shortsState = await loadShortsState();
  await saveShortsState(shortsState);
  await syncAll();
});

chrome.runtime.onStartup.addListener(() => {
  syncAll();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') return;

  if (CUSTOM_SITES_STORAGE_KEY in changes) {
    const change = changes[CUSTOM_SITES_STORAGE_KEY];
    syncCustom(change.newValue, change.oldValue);
  }

  if (SHORTS_STORAGE_KEY in changes) {
    syncShorts(changes[SHORTS_STORAGE_KEY].newValue);
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  const targetUrl = changeInfo.url ?? (changeInfo.status === 'loading' ? tab.url : null);
  if (!targetUrl) return;

  cachedCustomState =
    cachedCustomState.sites.length > 0 ? cachedCustomState : await loadCustomSitesState();
  cachedShortsState = await loadShortsState();
  await redirectTabIfBlocked(tabId, targetUrl);
});

chrome.runtime.onMessage.addListener((message, sender) => {
  if (typeof sender.tab?.id !== 'number') return;

  const senderUrl = sender.tab.url || '';

  if (message?.type === 'focusblock:youtube-shorts-detected') {
    loadShortsState().then((shortsState) => {
      cachedShortsState = shortsState;
      if (isYouTubeShortsBlocked(shortsState)) {
        redirectTab(sender.tab.id, 'YouTube Shorts', senderUrl);
      }
    });
  }

  if (message?.type === 'focusblock:instagram-reels-detected') {
    loadShortsState().then((shortsState) => {
      cachedShortsState = shortsState;
      if (isInstagramReelsBlocked(shortsState)) {
        redirectTab(sender.tab.id, 'Instagram Reels', senderUrl);
      }
    });
  }

  if (message?.type === 'focusblock:facebook-reels-detected') {
    loadShortsState().then((shortsState) => {
      cachedShortsState = shortsState;
      if (isFacebookReelsBlocked(shortsState)) {
        redirectTab(sender.tab.id, 'Facebook Reels', senderUrl);
      }
    });
  }
});
