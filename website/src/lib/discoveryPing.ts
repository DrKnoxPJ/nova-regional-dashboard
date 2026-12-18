const SITE_NAME = 'NOVA Entrepreneur Center';
const PING_ENDPOINT = 'http://rpc.pingomatic.com/';

// Track announcements separately for each active host, so switching domains starts a new feed.
const seenByOrigin = new Map<string, Set<string>>();
const initializedOrigins = new Set<string>();

export function pingForPosts(slugs: string[], siteOrigin: string): void {
  const origin = new URL(siteOrigin).origin;
  const seenSlugs = seenByOrigin.get(origin) ?? new Set<string>();
  const fresh = slugs.filter((slug) => slug.trim() && !seenSlugs.has(slug));
  for (const slug of fresh) seenSlugs.add(slug);
  seenByOrigin.set(origin, seenSlugs);
  if (!initializedOrigins.has(origin)) {
    initializedOrigins.add(origin);
    return; // The first render for a host should not replay old announcements.
  }
  if (fresh.length === 0) return;

  const body = [
    '<?xml version="1.0"?>',
    '<methodCall>',
    '<methodName>weblogUpdate.ping</methodName>',
    '<params>',
    `<param><value>${SITE_NAME}</value></param>`,
    `<param><value>${new URL('/', origin).toString()}</value></param>`,
    `<param><value>${new URL('/rss.xml', origin).toString()}</value></param>`,
    '</params>',
    '</methodCall>',
  ].join('');

  fetch(PING_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'text/xml' },
    body,
    signal: AbortSignal.timeout(5000),
  })
    .then((response) => {
      if (!response.ok) console.warn(`Discovery ping for ${fresh.length} new post(s) returned ${response.status}`);
    })
    .catch((error) => console.warn('Discovery ping failed:', error instanceof Error ? error.message : 'Unknown error'));
}
