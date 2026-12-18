import type { APIRoute } from 'astro';
import { getNovaEvents } from '../../lib/eventbrite';

export const prerender = false;

export const GET: APIRoute = async () => {
  const result = await getNovaEvents();
  return new Response(JSON.stringify(result), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=300',
    },
  });
};
