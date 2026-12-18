import { pennyFetch } from '../lib/penny';
import type { APIRoute } from 'astro';
import { getSiteOrigin } from '../lib/siteOrigin';
import { pingForPosts } from '../lib/discoveryPing';
import { isNewsletterIssuePost } from '../lib/newsletterIssues';
import { isNewsStory } from '../lib/resourceSeries';

export const prerender = false;
const xmlEscape = (value: string) => value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char] ?? char);
const cdata = (value: string) => `<![CDATA[${value.replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;

export const GET: APIRoute = async ({ url }) => {
  const origin = getSiteOrigin(url);
  let items = '';
  try {
    const key = import.meta.env.PENNY_API_KEY;
    const response = await pennyFetch('https://ai.marblism.com/api/penny/blog-posts', {
      headers: { 'x-penny-api-key': key },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Penny feed returned ${response.status}`);
    const data = await response.json();
    const posts = Array.isArray(data.posts) ? data.posts : [];
    pingForPosts(posts.map((post: any) => String(post?.slug ?? '')), origin);
    // This is the news feed: guide chapters live in the Start & Grow hub instead.
    items = posts.filter(isNewsStory).filter((post: any) => !isNewsletterIssuePost(post)).slice(0, 30).filter((post: any) => typeof post?.slug === 'string' && post.slug.trim()).map((post: any) => {
      const link = new URL(`/blog/${encodeURIComponent(post.slug)}`, origin).toString();
      const title = xmlEscape(String(post.title ?? 'NOVA EC story'));
      const date = post.dateScheduled && Number.isFinite(Date.parse(post.dateScheduled)) ? `<pubDate>${new Date(post.dateScheduled).toUTCString()}</pubDate>` : '';
      const description = String(post.html ?? post.markdown ?? '').slice(0, 3000).replace(/https?:\/\/(?:www\.)?novaec\.org/gi, origin).replace(/https?:\/\/nova-entrepreneurship-center-nova-ec\.marblism\.me/gi, origin);
      return `<item><title>${title}</title><link>${xmlEscape(link)}</link><guid isPermaLink="true">${xmlEscape(link)}</guid>${date}<description>${cdata(description)}</description></item>`;
    }).join('');
  } catch (error) {
    console.warn('NOVA RSS feed could not load Penny posts:', error instanceof Error ? error.message : 'Unknown error');
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>NOVA Entrepreneur Center</title><link>${xmlEscape(origin)}</link><description>News and stories from entrepreneurs and innovators across Southern Middle Tennessee.</description><language>en-us</language>${items}</channel></rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
};
