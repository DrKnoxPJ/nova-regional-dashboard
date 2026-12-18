import { baseSlug, type FeedPost } from './blogDates';

/** One Penny-maintained blog destination for each section of the Business Info Hub. */
export type HubSection = {
  step: string;
  label: string;
  title: string;
  description: string;
  /** Canonical slug the chapter's guide article should use. */
  slug: string;
  /** Extra known Penny slug patterns accepted for this chapter. */
  keywords: string[];
  /** A page on this site that accompanies the chapter, linked from its card. */
  companion?: { label: string; href: string };
  image: string;
  imageAlt: string;
  guidePath?: string;
};

export const HUB_SECTIONS: HubSection[] = [
  {
    step: '01',
    label: 'Ideation',
    title: 'Ideation: The Ten Questions That Shape Your Business',
    description: 'Work through NOVA’s ten bootcamp drivers: company purpose and tagline; the problem; the solution; why now; market size and customers; competition and why you are better; product; business model and how you make money; team; and the ask.',
    slug: 'business-plan-template-plan-and-set-up-your-business-from-idea-to-ein',
    image: '/images/guide-ideation-cartoon.webp',
    imageAlt: 'A founder pins a simple one-page business idea to a wall in a flat NOVA orange, black, and cream illustration.',
    guidePath: '/guides/ideation',
    keywords: [],
  },
  {
    step: '02',
    label: 'Setup',
    title: 'How to Start a Business: Entity, Registration and EIN Steps',
    description: 'Compare sole proprietorships, partnerships, LLCs and corporations; learn what entity filing, licenses, tax registrations and an EIN do, then follow the registration steps for where you operate.',
    slug: 'business-plan-template-plan-and-set-up-your-business-from-idea-to-ein',
    image: '/images/guide-setup-cartoon.webp',
    imageAlt: 'A founder completes a simple business registration form at a desk in a flat NOVA orange, black, and cream illustration.',
    guidePath: '/guides/setup',
    keywords: [],
  },
  {
    step: '03',
    label: 'Money',
    title: 'Business Banking and Accounting for a New Small Business',
    description: 'Learn about business bank accounts and tax filing, and compare accounting tools such as QuickBooks and Xero.',
    slug: 'money-banking-taxes-accounting-software-and-funding-for-your-business',
    image: '/images/guide-money-cartoon.webp',
    imageAlt: 'A flat illustration of receipts, a calculator and a notebook for small business finances.',
    keywords: [],
    guidePath: '/guides/money',
  },
  {
    step: '04',
    label: 'Funding',
    title: 'Startup Funding for Small Business: Grants, Loans, Investors',
    description: 'Review current Tennessee small-business funding options, check fit and eligibility, and consider grants alongside loans and investors.',
    slug: 'funding-grants-loans-and-investors',
    image: '/images/guide-funding-cartoon.webp',
    imageAlt: 'Orange, black and cream cartoon illustrating grant, loan and investment options for a small business.',
    keywords: ['small-business-grants-in-tennessee-where-to-find-funding-in-2026', 'grants-loans-and-investors-for-small-business', 'funding-options-for-your-business'],
    guidePath: '/guides/funding',
  },
  {
    step: '05',
    label: 'Branding',
    title: 'Small Business Branding: Name, Logo, Website and Social',
    description: 'Choose a business name, logo, and website, then build and scale your social media presence with practical tools and services.',
    slug: 'branding-how-to-build-your-brand-website-and-social-presence',
    image: '/images/guide-branding-cartoon.webp',
    imageAlt: 'NOVA orange, black and cream cartoon of a small business owner developing a brand identity.',
    keywords: ['branding-how-to-build-your-brand-website-and-social-presence', 'how-to-build-your-brand-website-and-social-presence'],
    guidePath: '/guides/branding',
  },
  {
    step: '06',
    label: 'Grow',
    title: 'How to Grow a Business: Finding and Keeping Customers',
    description: 'Find and keep your first customers with practical sales, marketing, and relationship-building steps.',
    slug: 'grow-how-to-find-and-keep-your-first-customers',
    image: '/images/guide-grow-cartoon.webp',
    imageAlt: 'A local farmer hands a customer a bag of produce at a town market.',
    keywords: ['grow-how-to-find-and-keep-your-first-customers', 'how-to-find-and-keep-your-first-customers'],
    guidePath: '/guides/grow',
  },
  {
    step: '07',
    label: 'Scale',
    title: 'How to Scale a Small Business: Suppliers, Partners and AI',
    description: 'Explore supplier sourcing, partnerships, automation, AI tools such as Marblism, CRMs, and business email to help scale your company.',
    slug: 'scale-how-to-scale-your-company-with-suppliers-partnerships-automation-and-ai',
    image: '/images/guide-scale-inline.webp',
    imageAlt: 'A person directing two vans as packages are loaded for delivery.',
    keywords: ['scale-how-to-scale-your-company-with-suppliers-partnerships-automation-and-ai', 'how-to-scale-your-company-with-suppliers-partnerships-automation-and-ai'],
    guidePath: '/guides/scale',
  },
];

/** Published slugs from Penny's new-site feed only. */
export const publishedSlugs = (posts: FeedPost[]): string[] =>
  posts.map((post) => String(post?.slug ?? '')).filter((slug) => slug.trim().length > 0);

/** Return a section's one published Penny post, or null until that post is live. */
export const publishedHubLink = (section: HubSection, slugs: string[]): string | null => {
  const normalized = slugs.map((slug) => ({ raw: slug, base: baseSlug(slug) }));
  const match = normalized.find(({ base }) => [section.slug, ...section.keywords].some((keyword) => base === keyword || base.startsWith(`${keyword}-`)));
  return match?.raw ?? null;
};

/**
 * The guide articles, identified by their published slug. These carry flat
 * illustrated artwork that renders in full colour; every other post is news
 * photography and stays black and white.
 */
export const GUIDE_SLUGS: string[] = [
  ...HUB_SECTIONS.flatMap((section) => [section.slug, ...section.keywords]),
];

/** True for articles linked from the Start & Grow chapter cards, including the Funding guide. */
export const isHubGuidePost = (slug: string): boolean => {
  const base = baseSlug(slug);
  return GUIDE_SLUGS.some((guide) => base === guide || base.startsWith(`${guide}-`));
};

/** The Funding chapter uses an existing grants story, which stays in the news list and photo style. */
const NEWS_PHOTO_SLUGS = ['small-business-grants-in-tennessee-where-to-find-funding-in-2026'];

/** True when a post is a guide chapter, which belongs to the Start & Grow hub and never the news feed. */
export const isGuidePost = (slug: string): boolean =>
  isHubGuidePost(slug) && !NEWS_PHOTO_SLUGS.some((news) => {
    const base = baseSlug(slug);
    return base === news || base.startsWith(`${news}-`);
  });

/** News stories only: the guide chapters live in the Start & Grow hub, never in the news feed. */
export const isNewsStory = (post: any): boolean => !isGuidePost(String(post?.slug ?? ''));

/** Drop guide chapters from a feed list, keeping the news posts in their own order. */
export const newsOnly = <T extends { slug?: string }>(posts: T[]): T[] => posts.filter(isNewsStory);

/** Blog post photographs receive the site's black-and-white treatment. Guide-page comic art uses a separate asset path and remains in color. */
export const artworkClass = (slug: string, extra = ''): string =>
  `${extra}${isGuidePost(slug) ? '' : ' grayscale'}`.trim();

/**
 * Card slots are wide (roughly 1.7:1) and photographs arrive in many shapes, so
 * `object-fit: cover` crops the long axis. People are usually in the upper part
 * of a frame, which is exactly what a centred crop removes, so a card photo
 * carrying people anchors above centre. A card can state its own framing with
 * `imagePosition`, and a card with a pre-cropped asset needs neither.
 */
export const DEFAULT_CARD_POSITION = '50% 20%';

/** Feed stories whose card photo carries people and needs the raised anchor. */
export const PEOPLE_CARD_SLUGS = ['nova-ec-featured-in-launchtn', 'opening-doors-to-entrepreneurship'];

/** The object-position for one card: its own framing, the people default, or centre. */
export const cardImagePosition = (post: { slug?: string; imagePosition?: string } = {}): string => {
  if (post.imagePosition) return post.imagePosition;
  const base = baseSlug(String(post.slug ?? ''));
  return PEOPLE_CARD_SLUGS.some((slug) => base === slug || base.startsWith(slug)) ? DEFAULT_CARD_POSITION : '50% 50%';
};

/** The style attribute value keeping a card photo framed without stretching it. */
export const cardImageStyle = (post: { slug?: string; imagePosition?: string } = {}): string =>
  `object-position:${cardImagePosition(post)}`;
