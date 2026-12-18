// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';

// The public address of the site. Canonical links, the sitemap, RSS and structured data use it.
// Override with SITE_URL (for example a staging address) when deploying somewhere else.
const site = process.env.SITE_URL || 'https://novaec.org';

// https://astro.build/config
export default defineConfig({
  site,
  // Vercel by default. ADAPTER=node builds a standalone Node server (any VPS, Render, Fly, Docker, local testing).
  adapter: process.env.ADAPTER === 'node' ? node({ mode: 'standalone' }) : vercel(),
  devToolbar: { enabled: false },
  security: {
    checkOrigin: true,
    // Astro hashes every script and style it emits and sends a Content-Security-Policy with them.
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data: https:",
        "font-src 'self' data:",
        "connect-src 'self' https://*.posthog.com https://challenges.cloudflare.com",
        "frame-src https://challenges.cloudflare.com",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      scriptDirective: {
        resources: ["'self'", 'https://*.posthog.com', 'https://challenges.cloudflare.com'],
      },
      styleDirective: {
        // Inline style="" attributes (image focal points and similar) stay allowed; <style> blocks are hashed.
        resources: ["'self'", { resource: "'unsafe-inline'", kind: 'attribute' }],
      },
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
