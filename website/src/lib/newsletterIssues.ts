/**
 * "Keeping It REAL" newsletter issues, rendered as a designed web page.
 *
 * The copy is the sent email, word for word: Payson requires the page to match
 * his HubSpot send, so nothing is paraphrased, expanded or invented here. An
 * issue is data only; the layout lives in src/pages/newsletter/[issue].astro.
 */
export type NewsletterCta = { label: string; href: string };
export type NewsletterBullet = { date: string; text: string };
export type NewsletterImage = {
  src: string;
  alt: string;
  /**
   * A hard ceiling in pixels for a graphic that is smaller than its container.
   * A chart is drawn at a fixed size; blowing it up past that size softens the
   * figures, so the cap sits at or below the file's own width.
   */
  maxWidth?: number;
  /**
   * Charts keep their colour: the colour carries the meaning, so they are the
   * one place a newsletter image is not converted to black and white.
   */
  color?: boolean;
};
export type NewsletterEventCard = {
  title: string;
  /** As the email prints it, e.g. "Nov 18 @ 11:30am". */
  when: string;
  where: string;
  description: string;
  href: string;
  image: string;
  imageAlt: string;
};
export type NewsletterSection = {
  /** The band's small kicker, e.g. "The Hype". */
  eyebrow?: string;
  title: string;
  /** Second line under the title, e.g. "Where We Need Your Support". */
  subhead?: string;
  paragraphs: string[];
  image?: string;
  imageAlt?: string;
  /** Which side the photograph sits on, so the two-column bands zig-zag. */
  imageSide?: 'left' | 'right';
  /** Display shape of the photograph, so nothing is stretched. */
  imageRatio?: 'portrait' | 'landscape' | 'square' | 'tall';
  imagePosition?: string;
  /** Stacked images, e.g. the advisory council slides, shown at natural width. */
  images?: NewsletterImage[];
  /** A dated one-per-line list, e.g. the Alliance log. */
  bullets?: NewsletterBullet[];
  /** Event cards, three across. */
  eventCards?: NewsletterEventCard[];
  cta?: NewsletterCta;
  /** Extra link lines rendered as plain prose with one link each. */
  links?: NewsletterCta[];
  /** "dark" bands alternate with "light" (cream) and "white" ones. */
  theme: 'dark' | 'light' | 'white';
};

export type NewsletterPartner = { name: string; logo: string; href: string };

export type NewsletterIssue = {
  /** Route segment and file name: /newsletter/<slug>. */
  slug: string;
  /** Used in the blog card and the page title. */
  title: string;
  /** Metadata only: the card date and structured data. Never printed in the body. */
  description: string;
  /** The day the issue went out. Metadata only, never a printed line. */
  publishedAt: string;
  /** The email's own preheader line. */
  preheader: string;
  /** First masthead line. */
  standfirst: string;
  /** Second masthead line. */
  masthead: string;
  /** The volume/issue line a newsletter masthead carries, e.g. "Issue #5". */
  issueLabel: string;
  /** The issue's date as the masthead prints it, e.g. "November 13, 2026". */
  issueDate: string;
  image: string;
  imageAlt: string;
  /**
   * A wide cover photograph that sits behind the masthead title. It is the
   * issue's own cover, so it is never reused inside a section. Falls back to
   * `image`, but every issue should carry one: the masthead is what makes the
   * page read as a newsletter rather than a blog post.
   */
  mastheadImage?: string;
  mastheadImageAlt?: string;
  /**
   * A second asset pre-cropped to the card ratio (roughly 1.7:1) for the blog
   * list and the homepage news row. Card slots are much wider than the issue
   * hero, and a near-square photo centre-cropped there loses the tops of heads,
   * so a card carries its own framing. Falls back to `image`.
   */
  cardImage?: string;
  /** Where a card crop anchors, when the card photo carries people. */
  cardImagePosition?: string;
  sections: NewsletterSection[];
  /** The heading printed above the partner logos, exactly as the email has it. */
  partnersHeading: string;
  partners: NewsletterPartner[];
  /** The address line the email signs off with, exactly as printed. */
  footerAddress: string;
};

export const NEWSLETTER_ISSUES: NewsletterIssue[] = [
  {
    slug: 'nov-26',
    title: "Keeping It REAL for November ’26: Space, Grants and a New Guide for Southern Middle TN",
    description:
      "November’s Keeping It REAL from the NOVA Entrepreneur Center: the space economy in Southern Middle Tennessee, TCAT Pulaski, Fashion Tech, small business grants, the FY27 numbers, the Alliance log, and upcoming NOVA events.",
    publishedAt: '2026-11-13T09:00:00',
    preheader: 'Space, Fashion, and Grants for the Rural Frontier',
    standfirst: 'The NOVA Entrepreneur Center Newsletter for Southern Middle TN',
    masthead: "Keeping it REAL for November ’26 FY27 & Beyond - Issue #5",
    issueLabel: 'Issue #5',
    issueDate: 'November 13, 2026',
    mastheadImage: '/images/newsletter-nov26-masthead.webp',
    mastheadImageAlt: 'Black and white view from orbit: a spacecraft with a long robotic arm suspended above the bright curve of the Earth, the station lit against open cloud and ocean.',
    image: '/images/newsletter-nov26-alliance.webp',
    imageAlt: 'Three NOVA EC team members standing together in front of the NOVA Entrepreneur Center sign.',
    cardImage: '/images/newsletter-nov26-alliance-card.webp',
    sections: [
      {
        eyebrow: 'The Hype',
        title: 'The Next Frontier Southern Middle Tennessee: Where Space, Innovation and Entrepreneurship Converge',
        theme: 'dark',
        image: '/images/newsletter-nov26-hype.webp',
        imageAlt: 'A commercial rocket climbing away from its launch tower through cloud and smoke.',
        imageSide: 'right',
        imageRatio: 'portrait',
        paragraphs: [
          'The future is moving at warp speed, and Southern Middle Tennessee has an extraordinary opportunity to help shape it. Artificial intelligence, aerospace engineering, robotics, advanced manufacturing, satellite technology, and commercial space exploration are transforming industries and creating entirely new markets.',
        ],
        cta: {
          label: 'Take Me There Now!',
          href: '/blog/southern-middle-tennessee-where-space-innovation-and-entrepreneurship-converge-ac4d2a75',
        },
      },
      {
        eyebrow: 'The Focus',
        title: 'Opening Doors to Entrepreneurship: NOVA EC Brings New Opportunities to TCAT Pulaski',
        theme: 'light',
        image: '/images/newsletter-nov26-focus.webp',
        imageAlt: 'Two students in welding helmets working together at a bench during a technical training session.',
        imageSide: 'left',
        imageRatio: 'landscape',
        paragraphs: [
          'A technical education can open the door to a rewarding career. But what if it could also open the door to owning a business?',
        ],
        cta: {
          label: 'Find Out More',
          href: '/blog/opening-doors-to-entrepreneurship-nova-ec-brings-new-opportunities-to-tcat-pulaski-917383d4',
        },
      },
      {
        title: 'The Startups : Fashion Tech',
        theme: 'white',
        image: '/images/newsletter-nov26-fashion.webp',
        imageAlt: 'Garments on hangers along a clothing rail in a boutique, one shirt patterned in small white dashes.',
        imageSide: 'right',
        imageRatio: 'landscape',
        paragraphs: [
          'A little creativity, a little technology, and a whole lot of possibilities. The fashion industry is entering an exciting new era.',
        ],
        cta: {
          label: 'More about Fashion',
          href: '/blog/fashiontech-where-style-meets-start-ups-1f8d1fc9',
        },
      },
      {
        eyebrow: 'The Radar',
        title: 'Small Business Grants in Tennessee: Where to Find Funding in 2026',
        theme: 'light',
        image: '/images/newsletter-nov26-radar.webp',
        imageAlt: 'A cotton harvester working across a field of white cotton under a wide sky.',
        imageSide: 'left',
        imageRatio: 'landscape',
        paragraphs: [
          "If you're searching for small business grants Tennessee opportunities, start with one important fact: grants are competitive and usually tied to a specific purpose, applicant type, location, or industry.",
        ],
        cta: {
          label: 'Read More',
          href: '/blog/small-business-grants-in-tennessee-where-to-find-funding-in-2026-b881b50e',
        },
      },
      {
        eyebrow: 'The Numbers',
        title: 'Achieving our goals for FY 27 (Cumulative Results)',
        theme: 'white',
        paragraphs: [],
        images: [
          {
            src: '/images/newsletter-nov26-numbers-goals-color.webp',
            alt: 'FY27 goals board: 7 NOVA events against a goal of 24 and 42 all years; 248 event participants against a goal of 500 and 1,476 all years; a map of the counties served by NOVA events to date, covering Wayne, Lawrence, Giles, Maury, Marshall, Lincoln, Moore, Bedford and Coffee; 44 startups served against a goal of 50 and 96 all years; 1,340 newsletter subscribers; and 44 mentoring sessions against a goal of 50 and 292 all years.',
            maxWidth: 600,
            color: true,
          },
          {
            src: '/images/newsletter-nov26-numbers-omtm-color.webp',
            alt: 'OMTM, One Metric That Matters: 5 companies inquiring on funding against a goal of 7, and $800K committed or funded against a goal of $500K.',
            maxWidth: 560,
            color: true,
          },
        ],
      },
      {
        title: 'The Alliance:',
        subhead: 'Who we talked to since the last newsletter',
        theme: 'dark',
        paragraphs: [],
        bullets: [
          { date: 'Nov 19', text: 'NOVA Start-up Boot Camp for Cosmetology Students' },
          { date: 'Nov 18', text: 'TCAT "Big Ideas" Event' },
          { date: 'Nov 4', text: 'TCAT Pulaski Start-up Boot Camp' },
          { date: 'Oct 30', text: 'NOVA Lunch & Learn (Pulaski) Intro to UT Space and the Future of Space Tech' },
          { date: 'Oct 28', text: 'NOVA EC Quarterly Advisory Council Meeting' },
          { date: 'Oct 22', text: 'University of TN Space Fall Open House and Presentation' },
          { date: 'Oct 22', text: 'Giles County Leadership Presentation' },
          { date: 'Oct 21', text: 'My Limb - Limb Loss Conference (event support for a NOVA EC start-up)' },
          { date: 'Oct 20', text: 'Proof LLC and NOVA Partnership Meeting' },
          { date: 'Oct 6', text: 'First Day of TCAT Pulaski Satellite office, office hours.' },
          { date: 'Oct 1', text: 'Presentation on Entrepreneurship to Vanderbilt University Entrepreneurship Classes.' },
          { date: 'Sep 30', text: 'Columbia State and NOVA Partnership Meeting' },
          { date: 'Sep 23', text: 'TCAT Pulaski and NOVA EC satellite office grand opening' },
          { date: 'Sep 17', text: 'Crowdfunding Workshop' },
          { date: 'Sep 14-16', text: 'Launch TN 3686 Innovation Conference' },
          { date: 'Sep 3', text: 'UT Space and NOVA Partnership Meeting' },
          { date: 'Aug 18', text: 'North Carolina Private Investor Meetings for NOVA EC Start-Ups' },
          { date: 'Aug 5', text: 'TCAT Advisory Board Meeting' },
          { date: 'Aug 3', text: 'SBDC and AssistTN Presentation' },
          { date: 'July 25', text: 'Tullahoma Noon Rotary Presentation' },
          { date: 'July 24', text: 'TCAT Job Fair' },
          { date: 'July 21', text: 'University of Tennessee Young Alumni Presentation' },
          { date: 'July 17', text: 'Meetings with Bloomberg Labs & Plug & Play' },
          { date: 'July 16', text: 'Pulaski Food & Beverage Meeting (sponsor NOVA EC)' },
          { date: 'July 14-17', text: 'Grant Writing Mentor Meetings for NOVA EC Start-Ups' },
          {
            date: 'July 13',
            text: 'University of TN Space Institute Boot Camp (for UT Space interns, aerospace engineering grad students, and the Tullahoma local community)',
          },
        ],
        image: '/images/newsletter-nov26-alliance.webp',
        imageAlt: 'Three NOVA EC team members standing together in front of the NOVA Entrepreneur Center sign.',
        imageRatio: 'square',
        imagePosition: '50% 30%',
      },
      {
        title: 'The Ask:',
        subhead: 'Where We Need Your Support',
        theme: 'white',
        paragraphs: [
          'We are always looking for professional mentors! Since NOVA has been growing, we are always on the lookout for qualified mentors. Please reach out to Shelley@novaec.org if you are interested.',
        ],
        cta: {
          label: 'Schedule a Mentoring Session',
          // The site's own booking page, where a visitor chooses Shelley or Payson.
          href: '/mentoring',
        },
      },
      {
        eyebrow: 'The Next',
        title: 'Upcoming Events Sponsored by NOVA',
        theme: 'light',
        paragraphs: [],
        eventCards: [
          {
            title: 'The Big Idea!',
            when: 'Nov 18 @ 11:30am',
            where: 'TCAT Pulaski',
            description:
              'NOVA talks to the UT Young Alumni. Have a business idea but not sure where to start? Aspiring entrepreneurs will learn how to identify a viable side hustle idea.',
            href: 'https://www.eventbrite.com/e/the-big-idea-tickets-2004509463766',
            image: '/images/newsletter-nov26-event-bigidea.webp',
            imageAlt: 'Sticky notes reading brilliant idea, awesome idea, creative idea, cool idea, great idea and the best idea around a lightbulb note.',
          },
          {
            title: 'Lunch & Learn: Intro to Quantum',
            when: 'Jan 20 @ 11:30am',
            where: 'Makeshift Pulaski',
            description:
              'As a key leader in our community, you are invited to join us for breakfast and an important conversation about agriculture and its impact on Giles County.',
            href: 'https://www.eventbrite.com/e/lunch-learn-intro-to-quantum-tickets-2004793719984',
            image: '/images/newsletter-nov26-event-quantum.webp',
            imageAlt: 'An abstract glowing sphere with light trails circling it, suggesting quantum technology.',
          },
          {
            title: 'NOVA Business Start-Up Boot Camp',
            when: 'Jan 29 @ 11:30am',
            where: 'Columbia State',
            description: "3686 is Tennessee's largest gathering of entrepreneurs, founders, investors, and ecosystem supporters in Tennessee.",
            href: 'https://www.eventbrite.com/e/nova-business-start-up-boot-camp-tickets-2004826411766',
            image: '/images/newsletter-nov26-event-bootcamp.webp',
            imageAlt: 'Event graphic reading Columbia State Boot Camp, Start. Fund. Sustain., Friday January 29 2027 at 8:30 AM.',
          },
        ],
      },
      {
        eyebrow: 'The Press: The Word On the Street',
        title: 'NOVA Featured in the LaunchTN Annual Report',
        theme: 'dark',
        paragraphs: [],
        links: [
          {
            label: 'LaunchTN Annual Report | InvestTN put $14.4 million to work in fiscal 2026',
            href: 'https://www.teknovation.biz/the-rural-think-tank-how-nova-is-changing-the-mindset-around-rural-entrepreneurship-in-tennessee/',
          },
        ],
      },
    ],
    partnersHeading: 'The NOVA Entrepreneur Center Operates with the Support & Partnership of:',
    partners: [
      { name: 'LaunchTN', logo: '/images/partner-launchtn.webp', href: 'https://launchtn.org/' },
      { name: 'UT Research Foundation', logo: '/images/partner-utrf.webp', href: 'https://utrf.tennessee.edu/' },
      { name: 'UT Space Institute', logo: '/images/partner-utsi.webp', href: 'https://www.utsi.edu/' },
      { name: 'University of Tennessee Southern', logo: '/images/partner-utsouthern.webp', href: 'https://utsouthern.edu/' },
      { name: 'Columbia State Community College', logo: '/images/partner-columbia-state.webp', href: 'https://www.columbiastate.edu/' },
      { name: 'TCAT Pulaski', logo: '/images/partner-tcat-pulaski.webp', href: 'https://tcatpulaski.edu/' },
    ],
    footerAddress: 'NOVA EC, 110 N 2nd St., Pulaski, Tennessee 38478, USA',
  },
];

const MONTH_NAMES = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

const normalizeNewsletterText = (value: unknown): string =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * True when a Penny feed post is a newsletter issue written as a blog body.
 *
 * Each issue belongs on its own designed page (/newsletter/<slug>), so a post
 * carrying the same issue must never appear in the blog list or the homepage
 * news row. Matching on the issue's month ("keeping it real for november 26")
 * and on the issue title means a new entry in NEWSLETTER_ISSUES hides that
 * month's blog post by itself, with no code change.
 */
export const isNewsletterIssuePost = (post: { slug?: string; title?: string }): boolean => {
  const slug = normalizeNewsletterText(String(post?.slug ?? '').replace(/-[0-9a-f]{8}$/i, ''));
  const title = normalizeNewsletterText(post?.title);
  return NEWSLETTER_ISSUES.some((issue) => {
    const published = new Date(issue.publishedAt);
    if (Number.isNaN(published.valueOf())) return false;
    const monthToken = `keeping it real for ${MONTH_NAMES[published.getMonth()]} ${String(published.getFullYear()).slice(-2)}`;
    const issueTitle = normalizeNewsletterText(issue.title).slice(0, 42);
    return slug.includes(monthToken) || (title.length > 0 && issueTitle.length > 0 && title.startsWith(issueTitle));
  });
};

/** The issue a feed post duplicates, so its blog URL can point at the issue page. */
export const newsletterIssueForPost = (post: { slug?: string; title?: string }): NewsletterIssue | undefined => {
  if (!isNewsletterIssuePost(post)) return undefined;
  const slug = normalizeNewsletterText(String(post?.slug ?? '').replace(/-[0-9a-f]{8}$/i, ''));
  const title = normalizeNewsletterText(post?.title);
  return NEWSLETTER_ISSUES.find((issue) => {
    const published = new Date(issue.publishedAt);
    const monthToken = Number.isNaN(published.valueOf())
      ? ''
      : `keeping it real for ${MONTH_NAMES[published.getMonth()]} ${String(published.getFullYear()).slice(-2)}`;
    const issueTitle = normalizeNewsletterText(issue.title).slice(0, 42);
    return (monthToken && slug.includes(monthToken)) || (title.length > 0 && issueTitle.length > 0 && title.startsWith(issueTitle));
  });
};

/**
 * One card per issue, for the blog list and the homepage news row. The card
 * links to the issue page, never to a blog post, and carries the issue date.
 */
export type NewsletterCard = {
  title: string;
  slug: string;
  url: string;
  displayDate: string;
  mediaUrls: string[];
  imageAlt: string;
  /** Anchors the card crop; unset means the card default in resourceSeries. */
  imagePosition?: string;
  newsletter: true;
};

export const newsletterCards = (): NewsletterCard[] =>
  NEWSLETTER_ISSUES.map((issue) => ({
    title: issue.title,
    slug: `newsletter/${issue.slug}`,
    url: `/newsletter/${issue.slug}`,
    displayDate: issue.publishedAt,
    mediaUrls: [issue.cardImage ?? issue.image],
    imageAlt: issue.imageAlt,
    imagePosition: issue.cardImagePosition,
    newsletter: true as const,
  }));

export const newsletterIssue = (slug: string): NewsletterIssue | undefined =>
  NEWSLETTER_ISSUES.find((issue) => issue.slug === slug);
