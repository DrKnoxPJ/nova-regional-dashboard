# NOVA Entrepreneur Center website

A copy of the novaec.org site that was built in Marblism, rebuilt to run on its own (Astro 7 + Tailwind 4).
Every page, guide, blog post, the newsletter issue and the Rural Frontier Entrepreneurship section are here.

## Run it

```bash
npm install
cp .env.example .env   # fill in what you have; everything is optional
npm run dev            # http://localhost:4321
```

## Deploy

- **Vercel (default):** import this folder (root directory `website`), add the env vars from `.env.example`, deploy, then point novaec.org at it.
- **Any Node host (Render, Fly, a VPS, Docker):** `ADAPTER=node npm run build && npm start` (listens on `PORT`, default 4321).

## Features and where they come from

| Feature | Source | Without a key |
| --- | --- | --- |
| Blog | Penny feed (`PENNY_API_KEY`) | Serves `src/data/blog-posts.json` (10 posts, snapshot Dec 18 2026) |
| Events | Eventbrite API (`EVENTBRITE_API_KEY`) | Serves `src/data/eventbrite-events.json` |
| Newsletter signup | HubSpot form, submitted server-side by `/api/subscribe` | Works (no key needed) |
| Mentoring booking | Calendly links | Works |
| Analytics | PostHog (`PUBLIC_POSTHOG_KEY`) | Off |
| Regional data | Links to the GitHub Pages dashboard | Works |

Blog images still load from Marblism's CDN. Run `npm run mirror-images` once to copy them into `public/images/blog`.

## Security fixes over the Marblism preview

- Production build only; no dev server exposed, `allowedHosts: true` removed.
- Content-Security-Policy (hash-based, from Astro), HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy (`src/middleware.ts`, `vercel.json`).
- `site` set to https://novaec.org (`SITE_URL` overrides), so canonical links, sitemap, RSS and robots.txt no longer point at a sandbox host.
- Newsletter signup goes through `/api/subscribe` with a honeypot, a minimum fill time, per-IP rate limiting, email validation, cross-site POST blocking, and optional Cloudflare Turnstile.
- Marblism editor hook (`walterNavigation.js`) removed.

## Known gaps

- `/images/entrepreneur-planning-rural-growth.webp` (Ideation guide) is missing on the original site too.
