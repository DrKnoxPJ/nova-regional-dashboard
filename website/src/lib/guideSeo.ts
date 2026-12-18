/** Structured data for the Start & Grow guide: Article, BreadcrumbList and FAQPage per chapter. */
export type GuideFaq = { q: string; a: string };
export type GuideSeo = { headline: string; description: string; crumb: string; faq: GuideFaq[] };

export const GUIDE_SEO: Record<string, GuideSeo> = {
  ideation: {
    headline: "Business Idea Validation: 10 Questions Before You Start",
    description: "Test a business idea before you spend money on it. Ten questions on customers, pricing, competition and cash, from NOVA's Start & Grow Guide.",
    crumb: "Ideation",
    faq: [
      { q: "1. Company purpose and tagline", a: "State what your company does, who it serves, and the plain-language promise you want customers to remember." },
      { q: "2. The problem", a: "Describe the specific frustration, unmet need, or costly task your intended customers face, using what you have learned from talking with them." },
      { q: "3. The solution", a: "Explain how your offer addresses that problem and what makes it practical, useful, or easier for customers." },
      { q: "5. Market size and customers", a: "Identify your first likely customers, where to find them, and how you will estimate the reachable market." },
    ],
  },
  setup: {
    headline: "How to Start a Business: Entity, Registration and EIN Steps",
    description: "Choose a sole proprietorship, partnership, LLC or corporation, then handle registration, licenses, tax accounts and an EIN. Step by step from NOVA EC.",
    crumb: "Setup",
    faq: [
      { q: "Which business structure should you choose?", a: "The right structure depends on ownership, liability, taxes, and how you expect to operate. Review the IRS overview of business structures, then get qualified advice if you are unsure." },
      { q: "What does it take to register a business?", a: "Registering a business is separate from forming an entity. Depending on where you operate and what you sell, you may need a local business license, a state tax account, a sales and use tax permit, and an employer account. Licenses usually come from a city or county office, while tax registration runs through your state revenue department. Fees and thresholds vary by state and by gross receipts, so confirm the amounts with the office that issues them." },
      { q: "After you register, how do you get an EIN?", a: "An Employer Identification Number (EIN) is a federal tax ID. Apply through the IRS EIN online application. It is free, and the IRS issues it immediately if your application is approved. You never have to pay a fee for an EIN, so avoid sites that charge." },
      { q: "Should you pay for help to start an LLC?", a: "Four options, each suited to a different kind of support. Check each provider\u2019s own site for current prices and services." },
    ],
  },
  money: {
    headline: "Business Banking and Accounting for a New Small Business",
    description: "Keep business and personal money separate, set a weekly routine, pick accounting software, and know which taxes and filings apply to your small business.",
    crumb: "Money",
    faq: [
      { q: "Choose a business bank account that fits your stage", a: "Open a dedicated account for business income and expenses as early as you can. Keeping business and personal money separate makes bookkeeping clearer, helps you monitor cash flow, and gives lenders a cleaner picture if you later apply for financing." },
      { q: "Which business tax filings should you check?", a: "The taxes and filings that apply depend on your business activity, location, and tax classification, so check the rules with a qualified CPA in your state. Most states impose some form of sales tax, gross receipts tax, or franchise tax, and the thresholds differ, so start with your own state revenue department rather than a national checklist." },
      { q: "What records can help you prepare for small business loans for startups?", a: "A consistent recordkeeping habit helps you understand your business and prepare for questions about financing. Keep your business transactions separate, and make sure your records show what money came in, what it paid for, and what the business still owes." },
      { q: "What funding options might fit your startup?", a: "Your main funding families are grants, debt, and equity. Debt includes SBA microloans made through nonprofit intermediaries, while equity means giving up some ownership in exchange for investment." },
    ],
  },
  funding: {
    headline: "Startup Funding for Small Business: Grants, Loans, Investors",
    description: "Compare small business grants, loans and investors, see what each expects from you, and learn how to prepare before you apply.",
    crumb: "Funding",
    faq: [
      { q: "Start with the right funding mindset", a: "A grant is not a general cash award for having a good business idea. It is funding for an eligible project that meets a program\u2019s goals, such as developing an agricultural product, improving energy efficiency, or researching technology for a federal agency." },
      { q: "Federal programs to check", a: "The U.S. Small Business Administration (SBA) says its grants are generally intended for organizations that support entrepreneurship, research, or other specialized purposes, not for starting or expanding an ordinary small business. Its grants page explains the main categories." },
      { q: "Raising money and getting a bank loan", a: "Most businesses in our region are not funded by a single grant. They are built from savings, revenue, and borrowed money, sometimes all three at once. If you need capital and a grant is not the fit, here is where to look." },
      { q: "A practical grant application checklist", a: "Before drafting, gather the basics. A grant advisor may ask for:" },
    ],
  },
  branding: {
    headline: "Small Business Branding: Name, Logo, Website and Social",
    description: "Build a brand beyond a logo: choose a name you can keep, get a first logo, and set up a website and social presence that support selling.",
    crumb: "Branding",
    faq: [
      { q: "What is branding, beyond a logo?", a: "Branding is what people say about your business when you\u2019re not in the room, along with the choices you make to make that impression true. Your name, colors, fonts, words, photos, and even the way you answer the phone all contribute." },
      { q: "How do you name a business without rushing the choice?", a: "Check whether the name is available before you get attached to it. A name that is easy to say, spell, and remember helps customers find you and tell others about you." },
      { q: "How should you design a logo that works everywhere?", a: "Start with a clear wordmark: your business name in a readable type style. Choose one or two colors that read well on a phone screen and on a black-and-white photocopy, plus one font you use consistently." },
      { q: "What should a small business website include?", a: "A small business website can start as a single page with your services, service area, phone number, hours, and a contact form. Make the key details easy to find, especially on a phone." },
    ],
  },
  grow: {
    headline: "How to Grow a Business: Finding and Keeping Customers",
    description: "Where to look for your first customers, why warm introductions beat cold outreach, how to hold your price, and where to get free help growing.",
    crumb: "Grow",
    faq: [
      { q: "Where should you look for your first customers?", a: "Start with one channel where your customers already shop, not five at once. It is easy to feel you need a website, advertising, and a presence at every local gathering right away. You do not." },
      { q: "Why do warm introductions beat cold outreach?", a: "Your first customers usually come from people who already know you, or from people they trust. Tell people what you sell and who you are trying to reach, and ask early supporters for introductions." },
      { q: "How do you sell in person and hold your price?", a: "Say the price clearly and do not apologize for it. When you meet a possible customer, make it easy for them to understand the offer and the next step. If the job needs a deposit, explain when it is due and what it covers. Put the work, price, timing, and any important limits in writing before you begin." },
      { q: "Where can you find free help and a business mentor?", a: "Several national and state organizations offer no-cost guidance and a business mentor. Services change, so verify details with each one." },
    ],
  },
  scale: {
    headline: "How to Scale a Small Business: Suppliers, Partners and AI",
    description: "Reduce supplier risk, structure partnerships that hold, and choose what to automate first, including where AI tools fit for a small business.",
    crumb: "Scale",
    faq: [
      { q: "How can supply chain management for small business reduce supplier risk?", a: "Good supply chain management for small business starts with knowing which supplier delay could stop your work, then lining up a second source before you need one. You do not need a backup vendor for every item. Start with the materials, ingredients, packaging, or services that would keep you from serving customers." },
      { q: "What makes a small business partnership work?", a: "A useful partnership has a clear customer or capability each side brings, written expectations, and a named person responsible for the work. Before you begin, agree on the scope, a start and end date, and how you will split the money." },
      { q: "What should you automate first as your business grows?", a: "Start by listing the three tasks you repeat every week, then automate the cheapest one first. That keeps the project small and helps you see whether the change saves time or reduces missed steps." },
      { q: "Which CRM for small business should you choose?", a: "The right CRM for small business is the simplest tool you will keep current. For a small team, the goal is to remember who contacted you, what they need, and when you should follow up." },
    ],
  },
  tennessee: {
    headline: "Starting a Business in Tennessee: Registration and Taxes",
    description: "Where Tennessee businesses register, which licenses and tax accounts apply, and what to keep after filing, with links to the official state pages.",
    crumb: "Tennessee",
    faq: [
      { q: "Choose a structure, then file with Tennessee", a: "If you decide to form an LLC or corporation, file with the Tennessee Secretary of State through its TNCaB business filing portal. Sole proprietorships and general partnerships generally do not form an entity with the Secretary of State, but may still have assumed-name, tax, licensing, or local requirements. Check the rules for your structure and business activity before operating." },
      { q: "Tennessee business license thresholds", a: "The Tennessee Department of Revenue describes these general business-license rules using business or taxable gross receipts. A county clerk and, where a city imposes its own business tax, the city official issue the licenses. Confirm how your receipts and location are treated with both offices." },
      { q: "Check the taxes that apply to your activity", a: "Business tax, sales and use tax, and franchise and excise tax have different rules. Whether a tax account or return applies depends on what you sell, where you operate, your receipts, and your entity and tax classification. The DOR's registration and licensing guidance explains business tax registration; use TNTAP, Tennessee's tax portal, for applicable state tax accounts and filings. Verify franchise and excise tax obligations separately with the Department of Revenue or a qualified tax professional." },
      { q: "Apply for an EIN directly with the IRS", a: "An Employer Identification Number is a federal tax ID. Apply free through the IRS EIN application. If you're forming an LLC or corporation, complete the state entity filing first. The IRS does not charge for an EIN; avoid third-party sites that charge just to submit the application." },
    ],
  },
};

export const ORG = (origin: string) => ({
  '@type': 'Organization',
  name: 'NOVA Entrepreneur Center',
  url: origin,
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
});

/** Article + BreadcrumbList for one chapter, with canonical URLs built from the serving host. */
export const chapterLd = (origin: string, path: string, seo: GuideSeo) => [
  {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: seo.headline,
    description: seo.description,
    url: `${origin}${path}`,
    mainEntityOfPage: { '@type': 'WebPage', '@id': `${origin}${path}` },
    author: ORG(origin),
    publisher: ORG(origin),
    isPartOf: { '@type': 'WebSite', name: 'NOVA Entrepreneur Center', url: origin },
    about: [
      { '@type': 'Thing', name: 'Small business' },
      { '@type': 'Thing', name: 'Entrepreneurship' },
    ],
    inLanguage: 'en-US',
  },
  {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: 'Start & Grow Guide', item: `${origin}/guides` },
      { '@type': 'ListItem', position: 3, name: seo.headline, item: `${origin}${path}` },
    ],
  },
];

/** FAQPage whose answers are the visible page text, word for word. */
export const faqLd = (seo: GuideSeo) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: seo.faq.map((item) => ({
    '@type': 'Question',
    name: item.q,
    acceptedAnswer: { '@type': 'Answer', text: item.a },
  })),
});
