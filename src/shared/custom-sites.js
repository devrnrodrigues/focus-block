export const CUSTOM_SITES_STORAGE_KEY = 'customSitesState';
const CUSTOM_SITE_RULE_BASE_ID = 1000;
const CUSTOM_SITE_RULE_MAX_ID = 1000000;

const DEFAULT_CUSTOM_SITES_STATE = {
  enabled: true,
  sites: [],
};

const DOMAIN_REGEX = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export function parseAndValidateDomain(rawValue) {
  const trimmed = String(rawValue ?? '').trim();

  if (!trimmed) {
    return { valid: false, error: 'Digite uma URL ou domínio.' };
  }

  if (/\s/.test(trimmed)) {
    return { valid: false, error: 'O endereço não pode conter espaços.' };
  }

  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed);
  if (hasScheme && !/^https?:\/\//i.test(trimmed)) {
    return { valid: false, error: 'Use um endereço http:// ou https:// válido.' };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(hasScheme ? trimmed : `https://${trimmed}`);
  } catch {
    return { valid: false, error: 'Endereço inválido.' };
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return { valid: false, error: 'Use um endereço http:// ou https:// válido.' };
  }

  const domain = parsedUrl.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');

  if (!DOMAIN_REGEX.test(domain)) {
    return { valid: false, error: 'Informe um domínio válido (ex.: youtube.com).' };
  }

  return { valid: true, domain };
}

function normalizeState(rawState) {
  if (!rawState || typeof rawState !== 'object') {
    return { ...DEFAULT_CUSTOM_SITES_STATE, sites: [] };
  }

  const enabled = typeof rawState.enabled === 'boolean' ? rawState.enabled : true;
  const rawSites = Array.isArray(rawState.sites) ? rawState.sites : [];
  const seen = new Set();
  const sites = [];

  for (const item of rawSites) {
    if (!item || typeof item !== 'object') continue;
    const parsed = parseAndValidateDomain(item.domain);
    if (!parsed.valid || seen.has(parsed.domain)) continue;
    seen.add(parsed.domain);
    sites.push({
      id: typeof item.id === 'string' && item.id ? item.id : crypto.randomUUID(),
      domain: parsed.domain,
      blocked: Boolean(item.blocked),
    });
  }

  return { enabled, sites };
}

export function findBlockedDomainForUrl(urlString, customState) {
  if (!urlString) return null;

  const normalized = normalizeState(customState);
  if (!normalized.enabled) return null;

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

  for (const site of normalized.sites) {
    if (!site.blocked) continue;
    if (hostname === site.domain || hostname.endsWith(`.${site.domain}`)) {
      return site.domain;
    }
  }

  return null;
}

export async function loadCustomSitesState() {
  const stored = await chrome.storage.local.get(CUSTOM_SITES_STORAGE_KEY);
  return normalizeState(stored[CUSTOM_SITES_STORAGE_KEY]);
}

export async function saveCustomSitesState(customState) {
  const normalized = normalizeState(customState);
  await chrome.storage.local.set({
    [CUSTOM_SITES_STORAGE_KEY]: normalized,
  });
  return normalized;
}

export function buildCustomSiteRules(customState) {
  const normalized = normalizeState(customState);
  if (!normalized.enabled) {
    return [];
  }

  return normalized.sites
    .filter((site) => site.blocked)
    .map((site, index) => ({
      id: CUSTOM_SITE_RULE_BASE_ID + index,
      priority: 1,
      action: { type: 'block' },
      condition: {
        requestDomains: [site.domain],
        resourceTypes: ['main_frame', 'sub_frame', 'xmlhttprequest'],
      },
    }));
}

export async function syncCustomSiteRules(customState) {
  const currentState = customState ?? (await loadCustomSitesState());
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existingRules
    .filter((rule) => rule.id >= CUSTOM_SITE_RULE_BASE_ID && rule.id < CUSTOM_SITE_RULE_MAX_ID)
    .map((rule) => rule.id);
  const addRules = buildCustomSiteRules(currentState);

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules,
  });

  return currentState;
}
