/**
 * Blog feed access.
 *
 * Posts come from the Penny feed (Marblism) when PENNY_API_KEY is set and the feed answers.
 * Otherwise the site serves the snapshot in src/data/blog-posts.json, so the blog keeps
 * working with no Marblism account at all. To add or edit a post without Penny, edit that file.
 *
 * pennyFetch() is a drop-in for fetch() on the feed URL and always resolves to a Response.
 */
import snapshot from '../data/blog-posts.json';

const FEED_URL = 'https://ai.marblism.com/api/penny/blog-posts';

function snapshotResponse(url: string): Response {
  const slug = new URL(url).searchParams.get('slug');
  const posts = (snapshot.posts as any[]).filter((post) => !slug || post.slug === slug);
  return new Response(JSON.stringify({ posts }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

export async function pennyFetch(url: string = FEED_URL, init: RequestInit = {}): Promise<Response> {
  const key = import.meta.env.PENNY_API_KEY;
  if (key && url.startsWith(FEED_URL)) {
    try {
      const response = await fetch(url, {
        ...init,
        headers: { ...(init.headers as Record<string, string> | undefined), 'x-penny-api-key': key },
        signal: init.signal ?? AbortSignal.timeout(7000),
      });
      if (response.ok) return response;
      console.warn(`Penny feed returned ${response.status}; using the bundled snapshot.`);
    } catch (error) {
      console.warn('Penny feed unreachable; using the bundled snapshot:', error instanceof Error ? error.message : error);
    }
  }
  return snapshotResponse(url);
}
