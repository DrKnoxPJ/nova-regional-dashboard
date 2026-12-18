import type { APIRoute } from 'astro';
import { getSiteOrigin } from '../lib/siteOrigin';

export const prerender = false;

export const GET: APIRoute = ({ url }) => {
  const origin = getSiteOrigin(url);
  const body = [
    'User-agent: *',
    'Allow: /',
    'Allow: /guides',
    'Allow: /blog/',
    'Disallow: /api/',
    '',
    'User-agent: GPTBot',
    'Allow: /',
    '',
    'User-agent: ClaudeBot',
    'Allow: /',
    '',
    'User-agent: PerplexityBot',
    'Allow: /',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    `Host: ${new URL(origin).host}`,
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
};
