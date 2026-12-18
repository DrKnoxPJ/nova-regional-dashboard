/** Sitewide structured data: the organisation, the website, and the guide hub. */
import { ORG, GUIDE_SEO } from './guideSeo';

export const siteLd = (origin: string) => [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${origin}/#organization`,
    name: 'NOVA Entrepreneur Center',
    alternateName: 'NOVA EC',
    url: origin,
    logo: `${origin}/images/nova-logo-brand.webp`,
    email: 'info@novaec.org',
    telephone: '+1-931-240-6997',
    address: {
      '@type': 'PostalAddress',
      streetAddress: '110 N 2nd St',
      addressLocality: 'Pulaski',
      addressRegion: 'TN',
      postalCode: '38478',
      addressCountry: 'US',
    },
    description:
      'NOVA Entrepreneur Center drives rural economic growth by helping entrepreneurs, builders and students launch, scale and fund ventures across 13 counties of Southern Middle Tennessee. NOVA EC is part of the LaunchTN network and is funded by a LaunchTN grant.',
    areaServed: { '@type': 'AdministrativeArea', name: 'Southern Middle Tennessee' },
    knowsAbout: [
      'Small business',
      'Entrepreneurship',
      'Business startup',
      'Rural economic development',
      'Agricultural business',
      'Advanced manufacturing',
    ],
    memberOf: { '@type': 'Organization', name: 'LaunchTN' },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${origin}/#website`,
    name: 'NOVA Entrepreneur Center',
    url: origin,
    publisher: { '@id': `${origin}/#organization` },
    inLanguage: 'en-US',
  },
];

const CHAPTERS = ['ideation', 'setup', 'money', 'funding', 'branding', 'grow', 'scale', 'tennessee'] as const;

export const guideHubLd = (origin: string) => [
  {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${origin}/guides#collection`,
    name: 'How to Start a Business in Tennessee',
    description:
      'Seven free chapters that take you from idea to first customers: validation, setup and EIN, money, funding, branding, growth and scale in Tennessee.',
    url: `${origin}/guides`,
    isPartOf: { '@id': `${origin}/#website` },
    publisher: { '@id': `${origin}/#organization` },
    inLanguage: 'en-US',
    hasPart: CHAPTERS.map((slug) => ({
      '@type': 'Article',
      name: GUIDE_SEO[slug].headline,
      description: GUIDE_SEO[slug].description,
      url: `${origin}/guides/${slug}`,
    })),
  },
  {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: 'Start & Grow Guide', item: `${origin}/guides` },
    ],
  },
];

export type LdEvent = {
  title: string;
  url: string;
  startUtc: string;
  endUtc?: string;
  timezone: string;
  venue: string;
  summary?: string;
};

export const eventsLd = (origin: string, events: LdEvent[]) =>
  events.slice(0, 12).map((event) => ({
    '@context': 'https://schema.org',
    '@type': 'EducationEvent',
    name: event.title,
    description: event.summary || `${event.title}, a NOVA Entrepreneur Center event in Southern Middle Tennessee.`,
    startDate: event.startUtc,
    ...(event.endUtc ? { endDate: event.endUtc } : {}),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    url: event.url,
    location: {
      '@type': 'Place',
      name: event.venue,
      address: {
        '@type': 'PostalAddress',
        addressLocality: event.venue,
        addressRegion: 'TN',
        addressCountry: 'US',
      },
    },
    organizer: { '@id': `${origin}/#organization` },
    isAccessibleForFree: true,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      url: event.url,
    },
  }));

/** A simple page-level graph for pages that are not articles: page type plus breadcrumbs. */
export const pageLd = (
  origin: string,
  path: string,
  name: string,
  description: string,
  type: 'WebPage' | 'AboutPage' | 'CollectionPage' | 'ContactPage' = 'WebPage',
  crumbs: { name: string; path: string }[] = [],
) => [
  {
    '@context': 'https://schema.org',
    '@type': type,
    '@id': `${origin}${path}#page`,
    name,
    description,
    url: `${origin}${path}`,
    isPartOf: { '@id': `${origin}/#website` },
    publisher: { '@id': `${origin}/#organization` },
    inLanguage: 'en-US',
  },
  {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
      ...crumbs.map((crumb, index) => ({
        '@type': 'ListItem',
        position: index + 2,
        name: crumb.name,
        item: `${origin}${crumb.path}`,
      })),
      { '@type': 'ListItem', position: crumbs.length + 2, name, item: `${origin}${path}` },
    ],
  },
];
