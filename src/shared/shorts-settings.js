export const SHORTS_STORAGE_KEY = 'shortsState';
export const YOUTUBE_SHORTS_ID = 'youtube-shorts';
export const INSTAGRAM_REELS_ID = 'instagram-reels';
export const FACEBOOK_REELS_ID = 'facebook-reels';
const YOUTUBE_SHORTS_RULE_ID = 1000001;
const INSTAGRAM_REELS_RULE_ID = 1000002;
const FACEBOOK_REELS_RULE_ID = 1000003;
const SHORTS_RULE_IDS = [YOUTUBE_SHORTS_RULE_ID, INSTAGRAM_REELS_RULE_ID, FACEBOOK_REELS_RULE_ID];

const DEFAULT_SHORTS_STATE = {
  enabled: true,
  items: {
    'youtube-shorts': false,
    'instagram-reels': false,
    'facebook-reels': false,
  },
};

function normalizeShortsState(rawState) {
  if (!rawState || typeof rawState !== 'object') {
    return {
      enabled: DEFAULT_SHORTS_STATE.enabled,
      items: { ...DEFAULT_SHORTS_STATE.items },
    };
  }

  const enabled = typeof rawState.enabled === 'boolean' ? rawState.enabled : true;
  const rawItems = rawState.items && typeof rawState.items === 'object' ? rawState.items : {};

  return {
    enabled,
    items: {
      'youtube-shorts': Boolean(rawItems['youtube-shorts']),
      'instagram-reels': Boolean(rawItems['instagram-reels']),
      'facebook-reels': Boolean(rawItems['facebook-reels']),
    },
  };
}

export function isYouTubeShortsBlocked(shortsState) {
  const normalized = normalizeShortsState(shortsState);
  return normalized.enabled && normalized.items[YOUTUBE_SHORTS_ID];
}

export function isInstagramReelsBlocked(shortsState) {
  const normalized = normalizeShortsState(shortsState);
  return normalized.enabled && normalized.items[INSTAGRAM_REELS_ID];
}

export function isFacebookReelsBlocked(shortsState) {
  const normalized = normalizeShortsState(shortsState);
  return normalized.enabled && normalized.items[FACEBOOK_REELS_ID];
}

export function isYouTubeShortsUrl(urlString) {
  if (!urlString) return false;

  let parsedUrl;
  try {
    parsedUrl = new URL(urlString);
  } catch {
    return false;
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return false;
  }

  const hostname = parsedUrl.hostname.toLowerCase().replace(/\.$/, '');
  const isYouTube = hostname === 'youtube.com' || hostname.endsWith('.youtube.com');
  if (!isYouTube) return false;

  return parsedUrl.pathname === '/shorts' || parsedUrl.pathname.startsWith('/shorts/');
}

export function extractInstagramReelShortcode(urlString) {
  if (!urlString) return null;

  let parsedUrl;
  try {
    parsedUrl = new URL(urlString);
  } catch {
    return null;
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return null;
  }

  const hostname = parsedUrl.hostname.toLowerCase().replace(/\.$/, '');
  const isInstagram = hostname === 'instagram.com' || hostname.endsWith('.instagram.com');
  if (!isInstagram) return null;

  const match = parsedUrl.pathname.match(/^\/reels?\/([^/?#]+)\/?$/);
  return match ? match[1] : null;
}

export function isInstagramReelsUrl(urlString) {
  if (!urlString) return false;

  let parsedUrl;
  try {
    parsedUrl = new URL(urlString);
  } catch {
    return false;
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return false;
  }

  const hostname = parsedUrl.hostname.toLowerCase().replace(/\.$/, '');
  const isInstagram = hostname === 'instagram.com' || hostname.endsWith('.instagram.com');
  if (!isInstagram) return false;

  return parsedUrl.pathname === '/reels' || parsedUrl.pathname === '/reels/';
}

export function extractFacebookReelId(urlString) {
  if (!urlString) return null;

  let parsedUrl;
  try {
    parsedUrl = new URL(urlString);
  } catch {
    return null;
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return null;
  }

  const hostname = parsedUrl.hostname.toLowerCase().replace(/\.$/, '');
  const isFacebook =
    hostname === 'facebook.com' ||
    hostname.endsWith('.facebook.com') ||
    hostname === 'fb.com' ||
    hostname.endsWith('.fb.com');
  if (!isFacebook) return null;

  const match = parsedUrl.pathname.match(/^\/reels?\/([^/?#]+)\/?$/);
  return match ? match[1] : null;
}

export function isFacebookReelsUrl(urlString) {
  if (!urlString) return false;

  let parsedUrl;
  try {
    parsedUrl = new URL(urlString);
  } catch {
    return false;
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return false;
  }

  const hostname = parsedUrl.hostname.toLowerCase().replace(/\.$/, '');
  const isFacebook =
    hostname === 'facebook.com' ||
    hostname.endsWith('.facebook.com') ||
    hostname === 'fb.com' ||
    hostname.endsWith('.fb.com');
  if (!isFacebook) return false;

  const path = parsedUrl.pathname;
  return (
    path === '/reel' ||
    path === '/reel/' ||
    path === '/reels' ||
    path === '/reels/' ||
    path === '/watch/reels' ||
    path === '/watch/reels/'
  );
}

export async function loadShortsState() {
  const stored = await chrome.storage.local.get(SHORTS_STORAGE_KEY);
  return normalizeShortsState(stored[SHORTS_STORAGE_KEY]);
}

export async function saveShortsState(shortsState) {
  const normalized = normalizeShortsState(shortsState);
  await chrome.storage.local.set({
    [SHORTS_STORAGE_KEY]: normalized,
  });
  return normalized;
}

export function buildShortsRules(shortsState) {
  const rules = [];

  if (isYouTubeShortsBlocked(shortsState)) {
    rules.push({
      id: YOUTUBE_SHORTS_RULE_ID,
      priority: 2,
      action: { type: 'block' },
      condition: {
        regexFilter: '^https?://([a-z0-9-]+\\.)*youtube\\.com/shorts(/|$|\\?)',
        resourceTypes: ['main_frame'],
      },
    });
  }

  if (isInstagramReelsBlocked(shortsState)) {
    rules.push({
      id: INSTAGRAM_REELS_RULE_ID,
      priority: 2,
      action: { type: 'block' },
      condition: {
        regexFilter: '^https?://([a-z0-9-]+\\.)*instagram\\.com/reels/?(\\?.*)?$',
        resourceTypes: ['main_frame'],
      },
    });
  }

  if (isFacebookReelsBlocked(shortsState)) {
    rules.push({
      id: FACEBOOK_REELS_RULE_ID,
      priority: 2,
      action: { type: 'block' },
      condition: {
        regexFilter: '^https?://([a-z0-9-]+\\.)*facebook\\.com/(reels?|watch/reels)/?(\\?.*)?$',
        resourceTypes: ['main_frame'],
      },
    });
  }

  return rules;
}

export async function syncShortsRules(shortsState) {
  const currentState = shortsState ? normalizeShortsState(shortsState) : await loadShortsState();
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existingRules
    .filter((rule) => SHORTS_RULE_IDS.includes(rule.id))
    .map((rule) => rule.id);
  const addRules = buildShortsRules(currentState);

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules,
  });

  return currentState;
}
