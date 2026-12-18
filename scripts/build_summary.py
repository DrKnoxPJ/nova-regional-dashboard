#!/usr/bin/env python3
"""Write plain-text versions of the dashboard for search engines and AI assistants.

Reads the files in ../data/ and writes:
  - index.html: the static summary between the SUMMARY markers (readable without JavaScript)
  - summary.md: the same facts as Markdown
  - data/counties.csv: one row per county, for anyone who wants the numbers
  - llms.txt: a guide to this site for AI assistants
  - sitemap.xml
Only the standard library is used. Run after update.py.
"""
import csv
import datetime
import html
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
SITE = os.environ.get("SITE_URL", "https://drknoxpj.github.io/nova-regional-dashboard/").rstrip("/") + "/"
NOVA = "https://novaec.org/"
NAMES = {"003": "Bedford", "031": "Coffee", "051": "Franklin", "055": "Giles", "081": "Hickman", "099": "Lawrence",
         "101": "Lewis", "103": "Lincoln", "117": "Marshall", "119": "Maury", "127": "Moore", "135": "Perry", "181": "Wayne"}


def load(name):
    try:
        with open(os.path.join(DATA, name + ".json")) as f:
            return json.load(f)
    except Exception:
        return None


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def fmt(v, kind="int"):
    if v is None:
        return "n/a"
    if kind == "int":
        return f"{round(v):,}"
    if kind == "usd":
        return f"${round(v):,}"
    if kind == "pct":
        return f"{v:.1f}%"
    return str(v)


def collect():
    c = {f: {"fips": f, "county": n} for f, n in NAMES.items()}
    meta = {}
    acs = load("acs_profile")
    if acs and acs.get("results"):
        head = acs["results"][0]
        for row in acs["results"][1:]:
            r = dict(zip(head, row))
            f = r.get("county")
            if f in c:
                c[f]["population"] = num(r.get("DP05_0001E"))
                c[f]["median_household_income"] = num(r.get("DP03_0062E"))
                c[f]["per_capita_income"] = num(r.get("DP03_0088E"))
                c[f]["median_home_value"] = num(r.get("DP04_0089E"))
    man = load("manifest") or {}
    meta["acs_year"] = man.get("acs_year")
    meta["checked"] = man.get("updated")
    laus = load("laus")
    if laus and laus.get("Results"):
        for s in laus["Results"]["series"]:
            sid, d = s["seriesID"], (s.get("data") or [None])[0]
            if not d:
                continue
            f, m = sid[7:10], sid[-2:]
            key = {"03": "unemployment_rate", "06": "labor_force"}.get(m)
            if f in c and key:
                c[f][key] = num(d["value"])
                meta["laus_period"] = f"{d['periodName']} {d['year']}"
    q = load("qcew_trend")
    if q and q.get("Results"):
        for s in q["Results"]["series"]:
            sid, d = s["seriesID"], (s.get("data") or [None])[0]
            if not d:
                continue
            f, t = sid[5:8], sid[8]
            if f in c and d.get("value") not in (None, "", "-"):
                c[f]["private_businesses" if t == "2" else "private_jobs"] = num(d["value"])
                meta["qcew_period"] = f"{d['periodName']} {d['year']}"
    bds = load("bds_entry_exit") or []
    if bds:
        y = max(r["year"] for r in bds)
        meta["bds_year"] = y
        for r in bds:
            if r["year"] == y and r["fips"] in c:
                c[r["fips"]]["opened"] = r.get("estabs_entry")
                c[r["fips"]]["closed"] = r.get("estabs_exit")
    apps = load("bfs_apps") or []
    if apps:
        y = max(r["year"] for r in apps)
        meta["bfs_year"] = y
        for r in apps:
            if r["year"] == y and r["fips"] in c:
                c[r["fips"]]["applications"] = r.get("applications")
    emp = load("tnecd_employers") or []
    for f in c:
        top = sorted([e for e in emp if e["fips"] == f], key=lambda e: -e["employees"])[:3]
        c[f]["top_employers"] = "; ".join(f"{e['employer']} ({e['employees']:,})" for e in top)
    return [c[f] for f in sorted(c, key=lambda k: NAMES[k])], meta


def region_totals(rows):
    def s(k):
        v = [r.get(k) for r in rows if r.get(k) is not None]
        return sum(v) if v else None
    lf = s("labor_force")
    unemp = sum((r.get("labor_force") or 0) * (r.get("unemployment_rate") or 0) / 100 for r in rows)
    return {"population": s("population"), "labor_force": lf, "unemployment_rate": (unemp / lf * 100) if lf else None,
            "private_businesses": s("private_businesses"), "private_jobs": s("private_jobs"),
            "opened": s("opened"), "closed": s("closed"), "applications": s("applications")}


def main():
    rows, meta = collect()
    t = region_totals(rows)
    acs = meta.get("acs_year")
    acs_span = f"{acs - 4} to {acs}" if acs else "latest"
    checked = (meta.get("checked") or datetime.datetime.now(datetime.timezone.utc).isoformat())[:10]
    lead = (f"The 13 Southern Middle Tennessee counties served by the NOVA Entrepreneur Center are home to "
            f"{fmt(t['population'])} residents (Census ACS {acs_span}) and {fmt(t['private_businesses'])} private "
            f"businesses with employees (BLS, {meta.get('qcew_period', 'latest quarter')}). The regional unemployment "
            f"rate was {fmt(t['unemployment_rate'], 'pct')} in {meta.get('laus_period', 'the latest month')} (BLS, not "
            f"seasonally adjusted). In {meta.get('bds_year', 'the latest year')}, {fmt(t['opened'])} business locations "
            f"opened and {fmt(t['closed'])} closed (Census Business Dynamics Statistics). In {meta.get('bfs_year', 'the latest year')}, "
            f"residents filed {fmt(t['applications'])} applications to start a new business (Census Business Formation Statistics).")

    cols = [("county", "County", None), ("population", "Population", "int"), ("labor_force", "Labor force", "int"),
            ("unemployment_rate", "Unemployment rate", "pct"), ("median_household_income", "Median household income", "usd"),
            ("private_businesses", "Private businesses", "int"), ("private_jobs", "Private jobs", "int"),
            ("opened", f"Businesses opened {meta.get('bds_year', '')}".strip(), "int"),
            ("closed", f"Businesses closed {meta.get('bds_year', '')}".strip(), "int"),
            ("applications", f"New business applications {meta.get('bfs_year', '')}".strip(), "int"),
            ("top_employers", "Largest employers (TNECD)", None)]

    # CSV
    with open(os.path.join(DATA, "counties.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["fips"] + [k for k, _, _ in cols])
        for r in rows:
            w.writerow(["47" + r["fips"]] + ["" if r.get(k) is None else r.get(k) for k, _, _ in cols])

    # Markdown
    md = [f"# Southern Middle Tennessee Regional Dashboard: key facts", "",
          f"Published by the [NOVA Entrepreneur Center]({NOVA}). Interactive dashboard: {SITE}", "",
          f"Data last checked {checked}.", "", lead, "",
          "| " + " | ".join(h for _, h, _ in cols) + " |", "|" + "---|" * len(cols)]
    for r in rows:
        md.append("| " + " | ".join((r["county"] + " County") if k == "county" else
                                    (r.get(k) or "n/a") if kind is None else fmt(r.get(k), kind)
                                    for k, _, kind in cols) + " |")
    md += ["", "Sources: U.S. Census Bureau (American Community Survey 5-year, Business Dynamics Statistics), "
           "U.S. Bureau of Labor Statistics (LAUS, QCEW), Tennessee Department of Economic and Community Development "
           "county profiles. Businesses count private establishments with paid employees.", "",
           f"Machine-readable: {SITE}data/counties.csv", ""]
    with open(os.path.join(ROOT, "summary.md"), "w") as f:
        f.write("\n".join(md))

    # Static HTML summary inside index.html
    e = html.escape
    tr = []
    for r in rows:
        cells = "".join(f"<td>{e(r['county'] + ' County') if k == 'county' else e(r.get(k) or 'n/a') if kind is None else e(fmt(r.get(k), kind))}</td>"
                        for k, _, kind in cols)
        tr.append(f"<tr>{cells}</tr>")
    block = (f'<section id="key-facts" class="smtn-sec smtn-card smtn-facts">\n'
             f'    <h2>Key facts for Southern Middle Tennessee</h2>\n'
             f'    <p>{e(lead)}</p>\n'
             f'    <details><summary>County-by-county figures (data checked {e(checked)})</summary>\n'
             f'    <div class="smtn-tablewrap"><table class="smtn-table"><thead><tr>'
             + "".join(f"<th>{e(h)}</th>" for _, h, _ in cols) + "</tr></thead><tbody>" + "".join(tr) +
             f'</tbody></table></div>\n'
             f'    <p class="smtn-note">Download: <a href="data/counties.csv">counties.csv</a> · <a href="summary.md">summary.md</a> · <a href="llms.txt">llms.txt</a></p>\n'
             f'    </details>\n  </section>')
    p = os.path.join(ROOT, "index.html")
    s = open(p).read()
    a, b = "<!-- SUMMARY:START -->", "<!-- SUMMARY:END -->"
    if a in s and b in s:
        s = s[:s.index(a) + len(a)] + "\n  " + block + "\n  " + s[s.index(b):]
        open(p, "w").write(s)

    # llms.txt
    with open(os.path.join(ROOT, "llms.txt"), "w") as f:
        f.write(f"""# Southern Middle Tennessee Regional Dashboard

> Economic dashboard for the 13 rural Tennessee counties served by the NOVA Entrepreneur Center ({NOVA}): Bedford, Coffee, Franklin, Giles, Hickman, Lawrence, Lewis, Lincoln, Marshall, Maury, Moore, Perry and Wayne. Covers population, workforce, unemployment, income, education, businesses by industry, business openings and closings, and top employers. Refreshed weekly from public government data. Data last checked {checked}.

{lead}

## Key pages
- [Interactive dashboard]({SITE}): charts, county map and tables; pick a county to filter every section
- [Key facts in Markdown]({SITE}summary.md): the current numbers for the region and each county
- [County data (CSV)]({SITE}data/counties.csv): one row per county

## Raw data (JSON, updated weekly)
- [Census ACS county profiles]({SITE}data/acs_profile.json)
- [BLS unemployment (LAUS)]({SITE}data/laus.json)
- [BLS businesses and jobs (QCEW)]({SITE}data/qcew_trend.json)
- [Census business openings and closings (BDS)]({SITE}data/bds_entry_exit.json)
- [Census new business applications (BFS)]({SITE}data/bfs_apps.json)
- [TNECD top employers]({SITE}data/tnecd_employers.json)
- [TNECD county business climate]({SITE}data/tnecd_facts.json)

## About NOVA Entrepreneur Center
- [NOVA Entrepreneur Center]({NOVA}): free mentoring, funding guidance and business support for founders, farmers and small business owners in Southern Middle Tennessee
- [Mentoring]({NOVA}mentoring/)
- [Events]({NOVA}events/)
- [About]({NOVA}about/)

## Notes
- Businesses count private establishments with paid employees (BLS QCEW, Census BDS); owners with no employees are not included.
- Census ACS figures are 5-year estimates with margins of error.
- Please cite "NOVA Entrepreneur Center, Southern Middle Tennessee Regional Dashboard" and the original agency.
""")

    # sitemap.xml
    with open(os.path.join(ROOT, "sitemap.xml"), "w") as f:
        f.write(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                f'  <url><loc>{SITE}</loc><lastmod>{checked}</lastmod><changefreq>weekly</changefreq></url>\n'
                f'  <url><loc>{SITE}summary.md</loc><lastmod>{checked}</lastmod><changefreq>weekly</changefreq></url>\n'
                f'</urlset>\n')
    print("wrote summary, counties.csv, llms.txt, sitemap.xml")


if __name__ == "__main__":
    main()
