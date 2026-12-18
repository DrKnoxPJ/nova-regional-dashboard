import { pennyFetch } from '../lib/penny';
import type { APIRoute } from 'astro';
import { getSiteOrigin } from '../lib/siteOrigin';
import { pingForPosts } from '../lib/discoveryPing';
import { NEWSLETTER_ISSUES, isNewsletterIssuePost } from '../lib/newsletterIssues';

export const prerender = false;

const xmlEscape = (value: string) => value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char] ?? char);
const staticPaths = ['/', '/about', '/events', '/mentoring', '/subscribe', '/blog', '/guides', '/guides/ideation', '/guides/setup', '/guides/money', '/guides/funding', '/guides/branding', '/guides/grow', '/guides/scale', '/guides/state-registrar', '/guides/tennessee', '/rural-frontier-entrepreneurship', '/rural-frontier-entrepreneurship/model', '/rural-frontier-entrepreneurship/evidence', '/rural-frontier-entrepreneurship/research', '/rural-frontier-entrepreneurship/future', '/privacy', '/terms', ...NEWSLETTER_ISSUES.map((issue) => `/newsletter/${issue.slug}`)];

export const GET: APIRoute = async ({ url }) => {
  const origin = getSiteOrigin(url);
  const urls = staticPaths.map((path) => `<url><loc>${xmlEscape(new URL(path, origin).toString())}</loc></url>`);
  try {
    const key = import.meta.env.PENNY_API_KEY;
    const response = await pennyFetch('https://ai.marblism.com/api/penny/blog-posts', {
      headers: { 'x-penny-api-key': key },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Penny feed returned ${response.status}`);
    const data = await response.json();
    // An issue lives on /newsletter/<slug>, so its blog post is not a page of this site.
    const posts = (Array.isArray(data.posts) ? data.posts : []).filter((post: any) => !isNewsletterIssuePost(post));
    pingForPosts(posts.map((post: any) => String(post?.slug ?? '')), origin);
    for (const post of posts) {
      if (typeof post?.slug !== 'string' || !post.slug.trim()) continue;
      const loc = new URL(`/blog/${encodeURIComponent(post.slug)}`, origin).toString();
      const date = post.updatedAt ?? post.dateScheduled;
      const lastmod = date && Number.isFinite(Date.parse(date)) ? `<lastmod>${new Date(date).toISOString()}</lastmod>` : '';
      urls.push(`<url><loc>${xmlEscape(loc)}</loc>${lastmod}</url>`);
    }
  } catch (error) {
    console.warn('NOVA sitemap could not add Penny blog posts:', error instanceof Error ? error.message : 'Unknown error');
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
};
