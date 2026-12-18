/**
 * Publication dates for blog posts shown on the NOVA site.
 *
 * The Penny feed stamps each post with the moment it was pushed to the feed,
 * not with the day the story was actually published. The article date therefore
 * comes from the WordPress post that carries the same slug (or title), with the
 * overrides below as an explicit, checked fallback.
 */
export type FeedPost = {
  slug?: string;
  title?: string;
  dateScheduled?: string;
  mediaUrls?: string[];
  [key: string]: unknown;
};

/** WordPress publish dates for the stories mirrored from novaec.org. */
const PUBLISHED_DATE_OVERRIDES: Record<string, string> = {
  'southern-middle-tennessee-where-space-innovation-and-entrepreneurship-converge': '2026-11-11T20:05:41',
  'opening-doors-to-entrepreneurship-nova-ec-brings-new-opportunities-to-tcat-pulaski': '2026-10-20T19:56:00',
  'fashiontech-where-style-meets-start-ups': '2026-09-08T14:48:00',
};

/** The feed appends a short hash to the WordPress slug; compare without it. */
export const baseSlug = (slug: string): string => String(slug ?? '').replace(/-[0-9a-f]{8}$/i, '').trim().toLowerCase();

const normalizeTitle = (title: string): string => String(title ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const isValidDate = (value: unknown): boolean => !Number.isNaN(new Date(String(value)).valueOf());

/** Synchronous lookup for cases where no network call is wanted (footer cards). */
export const knownPublishDate = (post: FeedPost): string | undefined => {
  const override = PUBLISHED_DATE_OVERRIDES[baseSlug(String(post?.slug ?? ''))];
  return override && isValidDate(override) ? override : undefined;
};

/** Resolve the date each post should display, keyed by slug. */
export async function resolveDisplayDates(posts: FeedPost[]): Promise<Record<string, string>> {
  const dates: Record<string, string> = {};
  const bySlug = new Map<string, string>();
  const byTitle = new Map<string, string>();
  try {
    const response = await fetch('https://novaec.org/wp-json/wp/v2/posts?per_page=100&_fields=date,slug,title,link', {
      signal: AbortSignal.timeout(6000),
    });
    if (response.ok) {
      const list = await response.json();
      for (const item of Array.isArray(list) ? list : []) {
        if (!isValidDate(item?.date)) continue;
        if (typeof item?.slug === 'string' && item.slug.trim()) bySlug.set(baseSlug(item.slug), item.date);
        const title = String(item?.title?.rendered ?? '').replace(/<[^>]*>/g, '');
        if (title.trim()) byTitle.set(normalizeTitle(title), item.date);
      }
    }
  } catch (error) {
    console.warn('NOVA could not load WordPress publish dates:', error instanceof Error ? error.message : 'Unknown error');
  }
  for (const post of posts) {
    const slug = String(post?.slug ?? '');
    if (!slug) continue;
    const resolved = knownPublishDate(post)
      ?? bySlug.get(baseSlug(slug))
      ?? byTitle.get(normalizeTitle(String(post?.title ?? '')))
      ?? (isValidDate(post?.dateScheduled) ? String(post.dateScheduled) : '');
    dates[slug] = resolved;
  }
  return dates;
}
