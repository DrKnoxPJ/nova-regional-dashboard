/**
 * NOVA events, from Eventbrite with a last-known-good fallback.
 *
 * Eventbrite rate-limits (429) and sometimes returns nothing at all. The calendar
 * and the event callouts must never empty out when that happens, so the last
 * successful list is kept and served until a newer one replaces it:
 *
 *   1. a live fetch, attempted at most once a day
 *   2. the last successful response, kept in the host's runtime cache
 *   3. src/data/eventbrite-events.json, a snapshot that ships with the build
 *
 * The daily refresh is triggered by /api/events/refresh, which a host scheduler
 * calls once a day; the same refresh also happens on the first request of the day
 * when no scheduler is configured, so the list never depends on the cron alone.
 * A failed refresh (429, empty answer, timeout, any error) never replaces the
 * stored list: the last successful one keeps being served.
 *
 * Refresh the snapshot with `node scripts/refresh-eventbrite-snapshot.mjs` after
 * NOVA publishes or changes a public event.
 */
import snapshotData from '../data/eventbrite-events.json';

export type NovaEvent = {
  id: string;
  title: string;
  url: string;
  summary: string;
  startUtc: string;
  /** ISO end time when Eventbrite provides one, otherwise an empty string. */
  endUtc: string;
  timezone: string;
  venue: string;
  image: string;
};

export type EventSource = 'live' | 'cache' | 'snapshot' | 'none';

export type EventbriteResult = {
  configured: boolean;
  events: NovaEvent[];
  error?: string;
  source?: EventSource;
  /** When the list was last confirmed against Eventbrite. */
  updatedAt?: string;
};

const ORGANIZATION_ID = '2951605085311';
const CACHE_KEY = 'nova-eventbrite-events-v1';
const ATTEMPT_KEY = 'nova-eventbrite-last-attempt-v1';
/** How long a stored list is trusted before the site asks Eventbrite again. */
const REFRESH_AFTER_MS = 24 * 60 * 60 * 1000;
/** A scheduled refresh closer than this to the last attempt is skipped, so no caller can drain the API quota. */
export const MIN_REFRESH_INTERVAL_MS = 20 * 60 * 60 * 1000;
const CACHE_TTL_SECONDS = 60 * 60 * 24 * 60;
const REQUEST_TIMEOUT_MS = 9000;

type StoredEvents = { fetchedAt: string; attemptedAt: string; events: NovaEvent[] };

/** Per-instance copy, so a single instance does not re-read or re-fetch per request. */
let memoryCopy: StoredEvents | null = null;
/** When this instance last asked Eventbrite, so failures are not retried per request. */
let lastAttemptAt: string | null = null;

const isEventArray = (value: unknown): value is NovaEvent[] =>
  Array.isArray(value) && value.every((event: any) => typeof event?.url === 'string' && typeof event?.startUtc === 'string');

function readStored(value: unknown): StoredEvents | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as StoredEvents;
  if (!isEventArray(candidate.events) || candidate.events.length === 0) return null;
  if (typeof candidate.fetchedAt !== 'string' || !Number.isFinite(Date.parse(candidate.fetchedAt))) return null;
  const attemptedAt = typeof candidate.attemptedAt === 'string' && Number.isFinite(Date.parse(candidate.attemptedAt)) ? candidate.attemptedAt : candidate.fetchedAt;
  return { fetchedAt: candidate.fetchedAt, attemptedAt, events: candidate.events };
}

/**
 * The host's runtime cache when it has one: it persists across requests and
 * instances, so a successful fetch survives a restart. When the host has none
 * the in-instance copy plus the shipped snapshot keep the events on screen.
 */
async function runtimeCache(): Promise<{ get: (key: string) => Promise<unknown>; set: (key: string, value: unknown, options?: { ttl?: number }) => Promise<void> } | null> {
  try {
    const mod: any = await import('@vercel/functions');
    const cache = mod?.getCache?.({ namespace: 'nova' });
    return cache && typeof cache.get === 'function' && typeof cache.set === 'function' ? cache : null;
  } catch {
    return null;
  }
}

async function readCache(): Promise<StoredEvents | null> {
  const cache = await runtimeCache();
  if (cache) {
    try {
      const stored = readStored(await cache.get(CACHE_KEY));
      if (stored) return stored;
    } catch (error) {
      console.warn('NOVA events cache could not be read:', error instanceof Error ? error.message : 'Unknown error');
    }
  }
  return memoryCopy;
}

async function writeCache(value: StoredEvents): Promise<void> {
  memoryCopy = value;
  const cache = await runtimeCache();
  if (!cache) return;
  try {
    await cache.set(CACHE_KEY, value, { ttl: CACHE_TTL_SECONDS });
  } catch (error) {
    console.warn('NOVA events cache could not be written:', error instanceof Error ? error.message : 'Unknown error');
  }
}

async function readAttempt(): Promise<string | null> {
  const cache = await runtimeCache();
  if (cache) {
    try {
      const value: any = await cache.get(ATTEMPT_KEY);
      if (typeof value?.attemptedAt === 'string' && Number.isFinite(Date.parse(value.attemptedAt))) return value.attemptedAt;
    } catch {
      /* fall through to this instance's own memory */
    }
  }
  return lastAttemptAt;
}

async function markAttempt(): Promise<void> {
  const attemptedAt = new Date().toISOString();
  lastAttemptAt = attemptedAt;
  const cache = await runtimeCache();
  if (!cache) return;
  try {
    await cache.set(ATTEMPT_KEY, { attemptedAt }, { ttl: CACHE_TTL_SECONDS });
  } catch {
    /* the stored list still protects the page */
  }
}

const snapshot: StoredEvents | null = readStored(snapshotData);

function normalize(raw: any[]): NovaEvent[] {
  return raw
    .filter((event: any) => event?.status === 'live' && event?.start?.utc && event?.url)
    .map((event: any) => ({
      id: String(event.id ?? ''),
      title: String(event.name?.text ?? event.name ?? 'NOVA Event').trim(),
      url: String(event.url),
      summary: String(event.summary ?? '').trim(),
      startUtc: String(event.start.utc),
      endUtc: String(event.end?.utc ?? ''),
      timezone: String(event.start.timezone ?? 'America/Chicago'),
      venue: String(event.venue?.name ?? event.venue?.address?.localized_area_display ?? (event.online_event ? 'Online' : 'Location details on Eventbrite')),
      image: String(event.logo?.original?.url ?? event.logo?.url ?? ''),
    }))
    .filter((event: NovaEvent) => event.title && event.url.startsWith('https://') && Number.isFinite(Date.parse(event.startUtc)) && (!event.image || event.image.startsWith('https://')))
    .sort((a: NovaEvent, b: NovaEvent) => Date.parse(a.startUtc) - Date.parse(b.startUtc));
}

/** One Eventbrite call. Reports why it failed instead of throwing, so callers can log it. */
type FetchOutcome = {
  stored: StoredEvents | null;
  httpStatus: number | null;
  reason: 'ok' | 'http-error' | 'empty' | 'network-error';
};

async function fetchLive(token: string): Promise<FetchOutcome> {
  const params = new URLSearchParams({ status: 'live', time_filter: 'current_future', order_by: 'start_asc', page_size: '50', expand: 'venue,logo' });
  try {
    const response = await fetch(`https://www.eventbriteapi.com/v3/organizations/${ORGANIZATION_ID}/events/?${params}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      console.warn(`Eventbrite events request returned ${response.status}; keeping the last successful event list.`);
      return { stored: null, httpStatus: response.status, reason: 'http-error' };
    }
    const data = await response.json();
    const events = normalize(Array.isArray(data?.events) ? data.events : []);
    if (events.length === 0) {
      console.warn('Eventbrite returned no upcoming events; keeping the last successful event list.');
      return { stored: null, httpStatus: response.status, reason: 'empty' };
    }
    const now = new Date().toISOString();
    return { stored: { fetchedAt: now, attemptedAt: now, events }, httpStatus: response.status, reason: 'ok' };
  } catch (error) {
    console.warn('NOVA Eventbrite calendar request failed:', error instanceof Error ? error.message : 'Unknown error');
    return { stored: null, httpStatus: null, reason: 'network-error' };
  }
}

/** Concurrent callers (a page render and the scheduler) share one Eventbrite request. */
let inFlightRefresh: Promise<FetchOutcome> | null = null;

async function performRefresh(token: string): Promise<FetchOutcome> {
  const running = inFlightRefresh ?? fetchLive(token);
  inFlightRefresh = running;
  try {
    return await running;
  } finally {
    if (inFlightRefresh === running) inFlightRefresh = null;
  }
}

/** A stored list ages, so an event shows until the day after it started. */
function prunePast(events: NovaEvent[]): NovaEvent[] {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  return events.filter((event) => Date.parse(event.startUtc) >= cutoff);
}

/** A stored list is trusted only while it holds an event that has not happened yet. */
function usable(value: StoredEvents): boolean {
  return prunePast(value.events).length > 0;
}

/** The best list to show when Eventbrite cannot answer: the stored one, else the shipped snapshot. */
function lastKnownGood(stored: StoredEvents | null): { value: StoredEvents; source: EventSource } | null {
  if (stored && usable(stored)) return { value: stored, source: 'cache' };
  if (snapshot && usable(snapshot)) return { value: snapshot, source: 'snapshot' };
  if (stored) return { value: stored, source: 'cache' };
  if (snapshot) return { value: snapshot, source: 'snapshot' };
  return null;
}

export async function getNovaEvents(): Promise<EventbriteResult> {
  const token = import.meta.env.EVENTBRITE_API_KEY;
  // No key: serve the bundled snapshot (src/data/eventbrite-events.json) so the page still lists events.
  if (!token) return snapshot ? { configured: true, events: prunePast(snapshot.events), source: 'snapshot', updatedAt: snapshot.fetchedAt } : { configured: false, events: [], source: 'none' };

  const stored = await readCache();
  const served = (value: StoredEvents, source: EventSource): EventbriteResult => ({
    configured: true,
    events: prunePast(value.events),
    source,
    updatedAt: value.fetchedAt,
  });

  // A stored list that still holds an upcoming event and was checked in the last day is current.
  if (stored && usable(stored) && Date.now() - Date.parse(stored.attemptedAt) < REFRESH_AFTER_MS) {
    return served(stored, 'cache');
  }

  // At most one Eventbrite attempt a day, whether it succeeds or not.
  const attemptedAt = stored?.attemptedAt ?? (await readAttempt());
  if (attemptedAt && Date.now() - Date.parse(attemptedAt) < REFRESH_AFTER_MS) {
    const fallback = lastKnownGood(stored);
    if (fallback) return served(fallback.value, fallback.source);
    return { configured: true, events: [], error: 'Event listings are temporarily unavailable.', source: 'none' };
  }

  const outcome = await performRefresh(token);
  await markAttempt();
  if (outcome.stored) {
    await writeCache(outcome.stored);
    return served(outcome.stored, 'live');
  }

  // Eventbrite is rate-limiting, erroring, or empty: keep the last good list.
  if (stored) {
    await writeCache({ ...stored, attemptedAt: new Date().toISOString() });
  }
  const fallback = lastKnownGood(stored);
  if (fallback) return served(fallback.value, fallback.source);

  return { configured: true, events: [], error: 'Event listings are temporarily unavailable.', source: 'none' };
}

export type RefreshOutcome = {
  /** True only when Eventbrite answered with a usable list and it was stored. */
  ok: boolean;
  /** True when a refresh ran too recently to call Eventbrite again. */
  skipped: boolean;
  /** Where the returned events came from. */
  source: EventSource;
  events: NovaEvent[];
  updatedAt?: string;
  httpStatus: number | null;
  reason: string;
};

/**
 * The scheduled daily refresh. Writes the new list only when Eventbrite answered;
 * a 429, an empty answer, a timeout or any other error leaves the previously
 * stored list in place and reports what happened.
 */
export async function refreshNovaEvents(options: { minIntervalMs?: number } = {}): Promise<RefreshOutcome> {
  const minIntervalMs = options.minIntervalMs ?? MIN_REFRESH_INTERVAL_MS;
  const token = import.meta.env.EVENTBRITE_API_KEY;
  const stored = await readCache();

  if (!token) {
    const fallback = lastKnownGood(stored);
    return { ok: false, skipped: true, source: fallback?.source ?? 'none', events: fallback ? prunePast(fallback.value.events) : [], updatedAt: fallback?.value.fetchedAt, httpStatus: null, reason: 'EVENTBRITE_API_KEY is not configured on this deployment.' };
  }

  const attemptedAt = stored?.attemptedAt ?? (await readAttempt());
  if (attemptedAt && Date.now() - Date.parse(attemptedAt) < minIntervalMs) {
    const fallback = lastKnownGood(stored);
    return { ok: false, skipped: true, source: fallback?.source ?? 'none', events: fallback ? prunePast(fallback.value.events) : [], updatedAt: fallback?.value.fetchedAt, httpStatus: null, reason: 'Refreshed recently; this call was skipped.' };
  }

  const outcome = await performRefresh(token);
  await markAttempt();
  if (outcome.stored) {
    await writeCache(outcome.stored);
    return { ok: true, skipped: false, source: 'live', events: prunePast(outcome.stored.events), updatedAt: outcome.stored.fetchedAt, httpStatus: outcome.httpStatus, reason: 'ok' };
  }

  if (stored) await writeCache({ ...stored, attemptedAt: new Date().toISOString() });
  const fallback = lastKnownGood(stored);
  const reason =
    outcome.reason === 'http-error' ? `Eventbrite returned HTTP ${outcome.httpStatus}.`
    : outcome.reason === 'empty' ? 'Eventbrite returned no upcoming events.'
    : outcome.reason === 'network-error' ? 'Eventbrite could not be reached.'
    : 'Eventbrite did not return a usable list.';
  return {
    ok: false,
    skipped: false,
    source: fallback?.source ?? 'none',
    events: fallback ? prunePast(fallback.value.events) : [],
    updatedAt: fallback?.value.fetchedAt,
    httpStatus: outcome.httpStatus,
    reason: fallback ? `${reason} The last successful event list is still being served.` : `${reason} No stored event list is available.`,
  };
}
