/** Absolute public origin: the configured `site` (SITE_URL, default https://novaec.org), or the local dev host. */
export function getSiteOrigin(url: URL): string {
  const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (isLocal) return `${url.protocol}//${url.host}`;
  const site = import.meta.env.SITE;
  if (site) return new URL(site).origin;
  return `https://${url.host}`;
}

/**
 * Retired guide paths, so a saved link keeps working after the guides moved to /guides.
 * Longest prefix first.
 */
const LEGACY_PATHS: [RegExp, string][] = [
  [/^\/start-and-grow\/statewide-registrar\b/i, '/guides/state-registrar'],
  [/^\/start-and-grow\/tennessee\b/i, '/guides/tennessee'],
  [/^\/start-and-grow\/plan\b/i, '/guides/ideation'],
  [/^\/start-and-grow\/register\b/i, '/guides/setup'],
  [/^\/start-and-grow\b/i, '/guides'],
  [/^\/guide\b(?!s)/i, '/guides'],
];

/**
 * Turn saved links to either NOVA host into paths relative to the site serving the article,
 * so no host is ever baked into a body and nothing breaks when the domain changes.
 */
export function normalizeInternalLinks(html: string): string {
  const ownHost = /https?:\/\/(?:www\.)?novaec\.org|https?:\/\/nova-entrepreneurship-center-nova-ec\.marblism\.me/gi;
  const rootOnly = /href=(["'])(?:https?:\/\/(?:www\.)?novaec\.org|https?:\/\/nova-entrepreneurship-center-nova-ec\.marblism\.me)\/?(["'])/gi;
  const withPath = /href=(["'])(?:https?:\/\/(?:www\.)?novaec\.org|https?:\/\/nova-entrepreneurship-center-nova-ec\.marblism\.me)(\/[^"']*)(["'])/gi;
  return html
    .replace(rootOnly, 'href=$1/$2')
    .replace(withPath, (_match, quote: string, path: string, close: string) => {
      const target = LEGACY_PATHS.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), path);
      return `href=${quote}${target}${close}`;
    })
    .replace(ownHost, '');
}
