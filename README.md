# Southern Middle Tennessee Regional Dashboard

A public dashboard for the 13 counties served by the NOVA Entrepreneur Center: population, workforce, income, education, startups and businesses. Built with free public data from the U.S. Census Bureau, the U.S. Bureau of Labor Statistics and the Tennessee Department of Economic and Community Development (TNECD). Hosted free on GitHub Pages, and the data refreshes itself every week.

## What's in here

| Path | What it is |
| --- | --- |
| `index.html` | The dashboard page |
| `assets/` | NOVA logo |
| `data/` | Data files the page reads. `geo.json` holds the county outlines and the two `tnecd_*.json` files hold TNECD's top employers and county facts; the rest are written by the update script |
| `scripts/build_summary.py` | Writes the plain-text key facts into the page, plus `summary.md`, `data/counties.csv`, `llms.txt` and `sitemap.xml`, so search engines and AI assistants can read the numbers |
| `scripts/update.py` | Pulls the latest Census and BLS data, including new business applications (Python standard library only) |
| `.github/workflows/update-data.yml` | Runs the update script every Monday and commits the new data |

## One-time setup (about 15 minutes)

1. **Get two free API keys**
   - BLS (required): https://data.bls.gov/registrationEngine/
   - Census (recommended): https://api.census.gov/data/key_signup.html
2. **Add them to the repository.** Settings, then Secrets and variables, then Actions, then New repository secret. Create `BLS_API_KEY` and `CENSUS_API_KEY`.
3. **Turn on GitHub Pages.** Settings, then Pages. Under Build and deployment choose "Deploy from a branch", branch `main`, folder `/ (root)`, and save.
4. **Load the first data.** Actions tab, then "Update dashboard data", then Run workflow. It takes about a minute. After that it runs by itself every Monday.
5. **Open the site** at `https://<your-username>.github.io/<repository-name>/`.

## Optional: use a NOVA web address

To show the dashboard at, for example, `dashboard.novaec.org`:

1. In the repository, Settings, then Pages, then Custom domain: enter `dashboard.novaec.org` and save.
2. Wherever novaec.org's DNS is managed (GoDaddy, for example), add a CNAME record: name `dashboard`, value `<your-username>.github.io`.
3. Back in Pages settings, tick "Enforce HTTPS" once it becomes available.

You can also embed the page inside a WordPress page with an iframe.

## How often the numbers change

- Unemployment and labor force (BLS LAUS): monthly
- Businesses, jobs and wages (BLS QCEW): quarterly, about five to six months after each quarter
- Population, income, education (Census ACS 5-year): yearly, usually in December
- New business applications (Census Business Formation Statistics): yearly; the latest release covers 2025
- Government jobs (BLS QCEW, federal, state and local): quarterly
- Self-employed businesses (Census Nonemployer Statistics): yearly, about two years behind
- SBA 7(a) and 504 loans (data.sba.gov FOIA files): quarterly; the 500 MB files are only downloaded when SBA posts a new quarter
- GDP and personal income (BEA county tables): yearly, usually in December
- Commuting (Census LEHD LODES): yearly
- Population estimates (Census): yearly, usually in March
- Building permits (Census Building Permits Survey): monthly year-to-date, final yearly
- Farms (USDA Census of Agriculture): every five years; only downloaded when a new census is published
- Home internet (Census ACS): yearly
- Remote workers (Census ACS DP03 worked from home): yearly
- Top employers and county business climate (TNECD county profiles): copied by hand in December 2026. To refresh, edit `data/tnecd_employers.json` and `data/tnecd_facts.json` from https://tnecd.com/county-profiles/

If a source fails during an update, the previous file is kept and the failure is listed in `data/manifest.json`.

## Notes on the data

- Businesses are private-sector establishments with payroll. Owners with no employees are not counted.
- BLS hides some small county figures to protect individual employers; those cells are left out of totals.
- Regional median income and home value are weighted averages of county medians.
- BLS reports wages in thousands of dollars; the page converts them to dollars.
- New business applications are EIN filings that signal a new business, including sole owners. Census adds a little random noise to county figures for privacy.
- TNECD employer headcounts are TNECD's estimates and include public employers such as schools and county government.

## Search engines and AI assistants

- The page carries a title, description, social-media preview image and structured data (schema.org Dataset and Organization), and links back to novaec.org throughout.
- The "Key facts" section near the bottom is plain HTML, rewritten each week, so crawlers and AI tools that don't run JavaScript still see the current numbers.
- `llms.txt`, `summary.md` and `data/counties.csv` give AI assistants and researchers the figures directly.
- After you set up a custom domain, change `SITE_URL` in the workflow (or the default in `scripts/build_summary.py`) and the canonical and og: links at the top of `index.html`, then add the site to Google Search Console and submit `sitemap.xml`. Search engines only read `robots.txt` at the root of a domain, so it takes effect once the site has its own domain.

## Staging (review before going live)

Changes go to `staging/` first and are reviewed at https://drknoxpj.github.io/nova-regional-dashboard/staging/ (orange "Staging preview" bar, hidden from search engines, same data as the live page). After review, `python scripts/stage.py promote` copies staging to the live page. `python scripts/stage.py stage` refreshes staging from the working copy.
