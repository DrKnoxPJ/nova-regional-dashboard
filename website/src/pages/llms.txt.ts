import type { APIRoute } from 'astro';
import { getSiteOrigin } from '../lib/siteOrigin';

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const origin = getSiteOrigin(url);
  const lines = [
    '# NOVA Entrepreneur Center',
    '',
    '> NOVA EC drives rural economic growth by helping entrepreneurs, builders, students, farmers and small businesses launch, scale and fund ventures across 13 counties of Southern Middle Tennessee.',
    '',
    'Three pillars: Connection, Commercialization and Capital. Core areas include small business and retail support, agricultural business programs, supply chain and technology advisory, advanced manufacturing, agriculture and agtech, aerospace and space technology.',
    '',
    '## Key pages',
    `- [Home](${origin}/): Rural entrepreneurship support and NOVA programs.`,
    `- [About](${origin}/about): NOVA mission, leadership, regional partners and a contact callout near the top with email, phone, address and newsletter signup.`,
    `- [Events](${origin}/events): Upcoming NOVA events and Eventbrite registration.`,
    `- [Mentoring](${origin}/mentoring): Book mentoring with Shelley Sarmiento or Payson Johnston.`,
    `- [Start & Grow Guide](${origin}/guides): NOVA’s step-by-step chapters, from ideation and setup through funding and growth.`,
    `- [Ideation guide](${origin}/guides/ideation): NOVA’s ten planning drivers to validate and organize an idea.`,
    `- [Setup guide](${origin}/guides/setup): Entity types, registration, licenses, tax accounts and EIN steps.`,
    `- [Money guide](${origin}/guides/money): Business banking, taxes and accounting software.`,
    `- [Funding guide](${origin}/guides/funding): Grants, loans and investors.`,
    `- [Branding guide](${origin}/guides/branding): Brand identity, websites and social presence.`,
    `- [Grow guide](${origin}/guides/grow): Finding and keeping customers.`,
    `- [Scale guide](${origin}/guides/scale): Suppliers, partnerships, automation and AI.`,
    `- [State registration directory](${origin}/guides/state-registrar): Official registration links for all 50 states.`,
    `- [Tennessee business registration and tax guide](${origin}/guides/tennessee): State-specific filing, license and tax details.`,
    `- [Rural Frontier Entrepreneurship](${origin}/rural-frontier-entrepreneurship): Concise RFE overview and links to the model, evidence, research and future-plan detail pages.`,
    `- [RFE model](${origin}/rural-frontier-entrepreneurship/model): Published definition and how rural industries connect with frontier technology.`,
    `- [RFE evidence](${origin}/rural-frontier-entrepreneurship/evidence): Dated delivered activities and reported measures, distinguished from outcomes.`,
    `- [RFE research](${origin}/rural-frontier-entrepreneurship/research): Published records and research framing.`,
    `- [RFE future plans](${origin}/rural-frontier-entrepreneurship/future): Proposed and planned work, clearly labeled as not yet delivered.`,
    `- [Blog](${origin}/blog): NOVA stories and updates.`,
    `- [RSS feed](${origin}/rss.xml): New blog posts in RSS format.`,
    `- [Privacy Notice](${origin}/privacy): How NOVA EC collects, uses, shares and retains information from the website, newsletter, mentoring bookings and event registrations.`,
    `- [Terms of Use](${origin}/terms): The terms that apply to your use of the NOVA EC website, guides, blog, events and mentoring information.`,
    `- [Sitemap](${origin}/sitemap.xml): Pages and published blog posts.`,
    '',
    'NOVA serves Bedford, Coffee, Franklin, Giles, Hickman, Lawrence, Lewis, Lincoln, Marshall, Maury, Moore, Perry and Wayne counties in Tennessee. NOVA EC is supported by Launch Tennessee and collaborates with UT Southern, UT Space Institute, UT Research Foundation and TCAT Pulaski.',
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
};
