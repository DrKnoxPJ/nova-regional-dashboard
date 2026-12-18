#!/usr/bin/env python3
"""Refresh the Southern Middle Tennessee dashboard data.

Pulls public data from the U.S. Census Bureau (American Community Survey) and the
U.S. Bureau of Labor Statistics (LAUS unemployment and QCEW businesses, jobs, wages),
and Census Business Formation Statistics (new business applications),
and writes one JSON file per dataset into ../data/.

Environment variables:
  BLS_API_KEY     required. Free key: https://data.bls.gov/registrationEngine/
  CENSUS_API_KEY  optional but recommended. Free key: https://api.census.gov/data/key_signup.html

Run:  python scripts/update.py
Only the standard library is used.
"""
import calendar
import csv
import datetime
import io
import re
import xml.etree.ElementTree as ET
import zipfile
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")

STATE = "47"
COUNTIES = ["003", "031", "051", "055", "081", "099", "101", "103", "117", "119", "127", "135", "181"]

ACS_PROFILE_VARS = ("NAME,DP05_0001E,DP02_0001E,DP03_0062E,DP03_0088E,DP04_0001E,DP04_0002E,DP04_0003E,"
                    "DP04_0089E,DP02_0059E,DP02_0062E,DP02_0063E,DP02_0064E,DP02_0065E,DP02_0066E,"
                    "DP03_0002E,DP03_0009PE,DP03_0025E,DP05_0018E,DP03_0046E,DP03_0049E")
ACS_INDUSTRY_VARS = ("NAME,DP03_0032E,DP03_0033E,DP03_0034E,DP03_0035E,DP03_0036E,DP03_0037E,DP03_0038E,"
                     "DP03_0039E,DP03_0040E,DP03_0041E,DP03_0042E,DP03_0043E,DP03_0044E,DP03_0045E")

# QCEW supersectors (private ownership): natural resources, construction, manufacturing,
# trade/transport/utilities, information, financial, professional and business,
# education and health, leisure and hospitality, other services.
SECTORS = ["1011", "1012", "1013", "1021", "1022", "1023", "1024", "1025", "1026", "1027"]

BLS_URL = "https://api.bls.gov/publicAPI/v2/timeseries/data/"
CENSUS_PAGE = "https://data.census.gov/table?q=DP05,DP02,DP03,DP04&d=ACS%205-Year%20Estimates%20Data%20Profiles"


def http_json(url, body=None):
    headers = {"User-Agent": "nova-regional-dashboard/1.0"}
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers)
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read().decode())


def write(name, obj):
    path = os.path.join(DATA, name + ".json")
    with open(path, "w") as f:
        json.dump(obj, f, separators=(",", ":"))
    print("wrote", path)


KEY_PROBLEMS = []


def acs(year, variables, use_key=True, geo=None, table="profile"):
    params = {"get": variables, **(geo or {"for": "county:" + ",".join(COUNTIES), "in": "state:" + STATE})}
    key = os.environ.get("CENSUS_API_KEY", "").strip()
    if key and use_key:
        params["key"] = key
    url = f"https://api.census.gov/data/{year}/acs/acs5" + (f"/{table}" if table else "") + "?" + urllib.parse.urlencode(params, safe=",:")
    req = urllib.request.Request(url, headers={"User-Agent": "nova-regional-dashboard/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            text = r.read().decode(errors="replace")
    except urllib.error.HTTPError as e:
        text = e.read().decode(errors="replace")
        raise RuntimeError(f"{year}: HTTP {e.code} {' '.join(text.split())[:160]}")
    if "Invalid Key" in text and "key" in params:
        # Fall back to a keyless request (allowed at low volume) and flag the key in the manifest.
        if "Census key rejected as invalid; ran without it" not in KEY_PROBLEMS:
            KEY_PROBLEMS.append("Census key rejected as invalid; ran without it")
        return acs(year, variables, use_key=False, geo=geo, table=table)
    try:
        return json.loads(text)
    except ValueError:
        # Census answers an unactivated or wrong key with an HTML page, not JSON.
        raise RuntimeError(f"{year}: not JSON ({' '.join(text.split())[:160]})")


def latest_acs_year():
    this_year = datetime.date.today().year
    problems = []
    for y in range(this_year, this_year - 4, -1):
        try:
            acs(y, "NAME")
            return y
        except Exception as e:
            problems.append(str(e))
    raise RuntimeError("No ACS 5-year vintage found. " + " | ".join(problems))


def bls(series, start, end, latest_only):
    key = os.environ.get("BLS_API_KEY")
    if not key:
        raise RuntimeError("BLS_API_KEY is not set")
    body = {"seriesid": series, "startyear": str(start), "endyear": str(end), "registrationkey": key}
    out = http_json(BLS_URL, body)
    if out.get("status") != "REQUEST_SUCCEEDED":
        raise RuntimeError("BLS: " + " ".join(out.get("message", [])))
    if latest_only:
        for s in out["Results"]["series"]:
            s["data"] = s.get("data", [])[:1]
    return out


COUNTY_NAMES = {"003": "Bedford", "031": "Coffee", "051": "Franklin", "055": "Giles", "081": "Hickman",
             "099": "Lawrence", "101": "Lewis", "103": "Lincoln", "117": "Marshall", "119": "Maury",
             "127": "Moore", "135": "Perry", "181": "Wayne"}


BFS_URL = "https://www.census.gov/econ/bfs/xlsx/bfs_county_apps_annual.xlsx"
XNS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def xlsx_rows(blob):
    """Read the first sheet of an .xlsx file with the standard library. Yields {column letter: text}."""
    z = zipfile.ZipFile(io.BytesIO(blob))
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).iter(XNS + "si"):
            shared.append("".join(t.text or "" for t in si.iter(XNS + "t")))
    sheet = sorted(n for n in z.namelist() if n.startswith("xl/worksheets/sheet"))[0]
    for row in ET.fromstring(z.read(sheet)).iter(XNS + "row"):
        out = {}
        for c in row.iter(XNS + "c"):
            col = re.match(r"[A-Z]+", c.get("r")).group()
            v = c.find(XNS + "v")
            if c.get("t") == "s" and v is not None:
                out[col] = shared[int(v.text)]
            elif c.get("t") == "inlineStr":
                out[col] = "".join(t.text or "" for t in c.iter(XNS + "t"))
            else:
                out[col] = v.text if v is not None else None
        yield out


def bfs():
    """Census Business Formation Statistics: new business applications (EIN filings) by county and year."""
    req = urllib.request.Request(BFS_URL, headers={"User-Agent": "Mozilla/5.0 (nova-regional-dashboard)"})
    with urllib.request.urlopen(req, timeout=300) as r:
        blob = r.read()
    header, rows = None, []
    for rec in xlsx_rows(blob):
        vals = list(rec.values())
        if header is None:
            if "state_fips" in vals:
                header = {v: k for k, v in rec.items() if v}
            continue
        if rec.get(header["state_fips"]) != STATE or rec.get(header["county_fips"]) not in COUNTY_NAMES:
            continue
        f = rec[header["county_fips"]]
        for name, col in header.items():
            m = re.fullmatch(r"BA(\d{4})", name or "")
            if m:
                try:
                    apps = int(float(rec.get(col)))
                except (TypeError, ValueError):
                    apps = None
                rows.append({"year": int(m.group(1)), "fips": f, "county": COUNTY_NAMES[f], "applications": apps})
    if not rows:
        raise RuntimeError("No Tennessee rows in the BFS county file")
    return rows


BFS_MONTHLY_URL = "https://www.census.gov/econ/bfs/csv/bfs_monthly.csv"
SECTOR_NAMES = {"NAICS11": "Agriculture, forestry, fishing", "NAICS21": "Mining, oil and gas", "NAICS22": "Utilities",
                "NAICS23": "Construction", "NAICSMNF": "Manufacturing", "NAICS42": "Wholesale trade", "NAICSRET": "Retail trade",
                "NAICSTW": "Transportation and warehousing", "NAICS51": "Information", "NAICS52": "Finance and insurance",
                "NAICS53": "Real estate", "NAICS54": "Professional and technical services", "NAICS55": "Management of companies",
                "NAICS56": "Administrative and support services", "NAICS61": "Educational services",
                "NAICS62": "Health care and social assistance", "NAICS71": "Arts and recreation",
                "NAICS72": "Accommodation and food services", "NAICS81": "Other services", "NONAICS": "Industry not given"}


def bfs_state():
    """Tennessee applications by type and U.S. applications by industry, full calendar years, not seasonally adjusted."""
    req = urllib.request.Request(BFS_MONTHLY_URL, headers={"User-Agent": "Mozilla/5.0 (nova-regional-dashboard)"})
    with urllib.request.urlopen(req, timeout=300) as r:
        recs = list(csv.DictReader(io.StringIO(r.read().decode())))
    months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]

    def annual(geo, naics, series):
        out = {}
        for x in recs:
            if x["sa"] == "U" and x["geo"] == geo and x["naics_sector"] == naics and x["series"] == series:
                vals = [x[m] for m in months]
                if all(v not in ("", None) for v in vals):
                    out[int(x["year"])] = sum(int(float(v)) for v in vals)
        return out

    tot, hba, wba, cba = (annual("TN", "TOTAL", s) for s in ("BA_BA", "BA_HBA", "BA_WBA", "BA_CBA"))
    tn = [{"year": y, "total": tot[y], "likely_employers": hba.get(y), "planned_wages": wba.get(y), "corporations": cba.get(y)}
          for y in sorted(tot)]
    last = max(tot)
    us = [{"year": last, "sector": name, "applications": annual("US", code, "BA_BA").get(last)}
          for code, name in SECTOR_NAMES.items()]
    if not tn or not any(r["applications"] for r in us):
        raise RuntimeError("BFS monthly file had no Tennessee or industry rows")
    return tn, us


NES_URL = "https://www2.census.gov/programs-surveys/nonemployer-statistics/datasets/{y}/historical-datasets/nonemp{yy}co.zip"
NES_SECTORS = {"00": "All industries", "11": "Agriculture, forestry, fishing", "21": "Mining, oil and gas", "22": "Utilities",
               "23": "Construction", "31-33": "Manufacturing", "42": "Wholesale trade", "44-45": "Retail trade",
               "48-49": "Transportation and warehousing", "51": "Information", "52": "Finance and insurance",
               "53": "Real estate", "54": "Professional and technical services", "56": "Administrative and support services",
               "61": "Educational services", "62": "Health care and social assistance", "71": "Arts and recreation",
               "72": "Accommodation and food services", "81": "Other services"}


def nes():
    """Census Nonemployer Statistics: businesses with no paid employees, by county, sector and year (receipts in dollars)."""
    rows, years = [], []
    this = datetime.date.today().year
    for y in range(this, this - 12, -1):
        url = NES_URL.format(y=y, yy=str(y)[2:])
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (nova-regional-dashboard)"})
            with urllib.request.urlopen(req, timeout=300) as r:
                blob = r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                continue
            raise
        if blob[:2] != b"PK":
            continue
        z = zipfile.ZipFile(io.BytesIO(blob))
        name = next(n for n in z.namelist() if n.lower().endswith((".txt", ".csv")))
        text = z.read(name).decode("latin-1")
        latest = not years
        for rec in csv.DictReader(io.StringIO(text)):
            rec = {k.strip().upper(): (v or "").strip() for k, v in rec.items() if k}
            if rec.get("ST") != STATE or rec.get("CTY") not in COUNTY_NAMES:
                continue
            code = rec.get("NAICS")
            if code not in NES_SECTORS or (not latest and code != "00"):
                continue
            def num(v):
                try:
                    return int(float(v))
                except ValueError:
                    return None
            est, rcp = num(rec.get("ESTAB", "")), num(rec.get("RCPTOT", ""))
            rows.append({"year": y, "fips": rec["CTY"], "county": COUNTY_NAMES[rec["CTY"]], "naics": code,
                         "sector": NES_SECTORS[code], "businesses": est,
                         "receipts": rcp * 1000 if rcp is not None else None})
        years.append(y)
        if len(years) >= 7:
            break
    if not rows:
        raise RuntimeError("No Tennessee rows in the Nonemployer Statistics files")
    return rows


SBA_PAGE = "https://data.sba.gov/dataset/7a-504-foia"
SBA_FILES = ("FOIA_7a_FY2020_Present", "FOIA_7a_FY2010_FY2019", "FOIA_504_FY2010_Present")


def sba(local_dir=None):
    """SBA 7(a) and 504 loan approvals for projects in the 13 counties, FY2010 to date (public FOIA files).

    Borrower names and addresses are left out on purpose. Skips the large downloads when the
    as-of date on SBA's page matches the file we already have."""
    req = urllib.request.Request(SBA_PAGE, headers={"User-Agent": "Mozilla/5.0 (nova-regional-dashboard)"})
    with urllib.request.urlopen(req, timeout=120) as r:
        page = r.read().decode("utf-8", "replace")
    links = {}
    for stem in SBA_FILES:
        m = re.findall(r'https://data\.sba\.gov/[^"\s]*' + stem + r'_asof_(\d{6})\.csv', page)
        if not m:
            raise RuntimeError(f"No link for {stem} on the SBA page")
        asof = max(m)
        links[stem] = (re.search(r'https://data\.sba\.gov/[^"\s]*' + stem + "_asof_" + asof + r"\.csv", page).group(0), asof)
    asof = max(a for _, a in links.values())
    try:
        with open(os.path.join(DATA, "sba_loans.json")) as f:
            old = json.load(f)
        if old.get("asof") == asof and old.get("loans"):
            print("SBA files unchanged (as of", asof + "), keeping data/sba_loans.json")
            return None
    except (OSError, ValueError):
        pass
    names = {v.upper(): k for k, v in COUNTY_NAMES.items()}
    loans = []
    for stem, (url, _) in links.items():
        if local_dir:
            fh = open(os.path.join(local_dir, url.rsplit("/", 1)[1]), "rb")
        else:
            fh = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (nova-regional-dashboard)"}), timeout=600)
        with fh:
            for rec in csv.DictReader(io.TextIOWrapper(fh, encoding="latin-1", newline="")):
                if rec.get("ProjectState") != "TN":
                    continue
                fips = names.get((rec.get("ProjectCounty") or "").strip().upper())
                if not fips:
                    continue
                def num(v):
                    try:
                        return float(v)
                    except (TypeError, ValueError):
                        return None
                is504 = "504" in stem
                loans.append({"program": "504" if is504 else "7(a)", "fy": int(rec["ApprovalFY"]),
                              "date": (rec.get("ApprovalDate") or "")[:10], "fips": fips, "county": COUNTY_NAMES[fips],
                              "amount": num(rec.get("GrossApproval")),
                              "guaranteed": None if is504 else num(rec.get("SBAGuaranteedApproval")),
                              "industry": (rec.get("NaicsDescription") or "").strip() or None,
                              "naics": (rec.get("NaicsCode") or "")[:2] or None,
                              "lender": ((rec.get("CDC_Name") if is504 else rec.get("BankName")) or "").strip() or None,
                              "jobs": num(rec.get("JobsSupported")),
                              "business_age": (rec.get("BusinessAge") or "").strip() or None,
                              "city": (rec.get("BorrCity") or "").strip().title() or None,
                              "franchise": bool((rec.get("FranchiseName") or "").strip())})
    if not loans:
        raise RuntimeError("No loans for the 13 counties in the SBA files")
    loans.sort(key=lambda x: (x["fy"], x["date"]))
    return {"asof": asof, "source": SBA_PAGE, "loans": loans}


BEA_ZIP = "https://apps.bea.gov/regional/zip/{t}.zip"
BEA_GDP_LINES = {"1": "All industries", "3": "Agriculture, forestry, fishing", "6": "Mining, oil and gas", "10": "Utilities",
                 "11": "Construction", "12": "Manufacturing", "34": "Wholesale trade", "35": "Retail trade",
                 "36": "Transportation and warehousing", "45": "Information", "51": "Finance and insurance",
                 "56": "Real estate", "60": "Professional and technical services", "64": "Management of companies",
                 "65": "Administrative and support services", "69": "Educational services",
                 "70": "Health care and social assistance", "76": "Arts and recreation",
                 "79": "Accommodation and food services", "82": "Other services", "83": "Government"}


def bea_table(table, keep):
    """Rows for Tennessee and the 13 counties from a BEA regional zip: {(fips, line): {year: value}}."""
    req = urllib.request.Request(BEA_ZIP.format(t=table), headers={"User-Agent": "Mozilla/5.0 (nova-regional-dashboard)"})
    with urllib.request.urlopen(req, timeout=300) as r:
        z = zipfile.ZipFile(io.BytesIO(r.read()))
    name = next(n for n in z.namelist() if n.startswith(table + "_TN_") and n.endswith(".csv"))
    out = {}
    wanted = {STATE + "000"} | {STATE + c for c in COUNTIES}
    reader = csv.reader(io.StringIO(z.read(name).decode("latin-1")))
    head = next(reader)
    years = [(i, int(h)) for i, h in enumerate(head) if h.strip().isdigit()]
    for row in reader:
        if len(row) < len(head) or row[0].strip().strip('"') not in wanted or row[4].strip() not in keep:
            continue
        vals = {}
        for i, y in years:
            v = row[i].strip()
            try:
                vals[y] = float(v)
            except ValueError:
                vals[y] = None  # (D) withheld, (NA), (NM)
        out[(row[0].strip().strip('"'), row[4].strip())] = vals
    return out


def bea():
    """BEA county personal income, per-capita income and GDP (yearly), plus GDP by industry for the latest year."""
    inc = bea_table("CAINC1", {"1", "2", "3"})
    gdp = bea_table("CAGDP1", {"1", "3"})
    ind = bea_table("CAGDP2", set(BEA_GDP_LINES))
    rows, sectors = [], []
    last = max(y for v in gdp.values() for y, x in v.items() if x is not None)
    for fips in [STATE + "000"] + [STATE + c for c in COUNTIES]:
        f = fips[2:]
        name = "Tennessee" if f == "000" else COUNTY_NAMES[f]
        for y in range(last - 10, last + 1):
            def g(tab, line, scale=1):
                v = tab.get((fips, line), {}).get(y)
                return None if v is None else round(v * scale)
            rows.append({"year": y, "fips": f, "county": name,
                         "personal_income": g(inc, "1", 1000), "population": g(inc, "2"),
                         "per_capita_income": g(inc, "3"),
                         "real_gdp": g(gdp, "1", 1000), "gdp": g(gdp, "3", 1000)})
        for line, label in BEA_GDP_LINES.items():
            v = ind.get((fips, line), {}).get(last)
            sectors.append({"year": last, "fips": f, "county": name, "line": int(line), "sector": label,
                            "gdp": None if v is None else round(v * 1000)})
    return {"latest_year": last, "years": rows, "gdp_by_industry": sectors,
            "source": "https://apps.bea.gov/regional/downloadzip.htm"}


LODES = "https://lehd.ces.census.gov/data/lodes/LODES8/{st}/od/{st}_od_{part}_JT00_{y}.csv.gz"
COUNTY_FILE = "https://www2.census.gov/geo/docs/reference/codes2020/national_county2020.txt"


def get_bytes(url, timeout=300):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (nova-regional-dashboard)"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def lodes(cache=None):
    """Census LEHD LODES commuting flows (all jobs): where residents of each county work and where
    the people who work there live. Uses Tennessee's file plus every other state's 'aux' file so
    residents who work across the state line are counted."""
    import gzip
    listing = get_bytes("https://lehd.ces.census.gov/data/lodes/LODES8/tn/od/").decode("latin-1")
    year = max(int(y) for y in re.findall(r"tn_od_main_JT00_(\d{4})\.csv\.gz", listing))
    names, states = {}, []
    for line in get_bytes(COUNTY_FILE).decode("latin-1").splitlines()[1:]:
        p = line.split("|")
        if len(p) > 4:
            names[p[1] + p[2]] = (p[4].replace(" County", ""), p[0])
            if p[0] not in states:
                states.append(p[0])
    ours = {STATE + c for c in COUNTIES}
    flows = {}  # (home county, work county) -> jobs, only where one end is in the region
    def read(st, part):
        url = LODES.format(st=st.lower(), part=part, y=year)
        try:
            if cache and os.path.exists(os.path.join(cache, url.rsplit("/", 1)[1])):
                blob = open(os.path.join(cache, url.rsplit("/", 1)[1]), "rb").read()
            else:
                blob = get_bytes(url)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return False
            raise
        for row in csv.reader(io.StringIO(gzip.decompress(blob).decode("latin-1"))):
            w, h = row[0][:5], row[1][:5]
            if w in ours or h in ours:
                try:
                    flows[(h, w)] = flows.get((h, w), 0) + int(row[2])
                except ValueError:
                    pass
        return True
    read("TN", "main")
    read("TN", "aux")
    missing = [st for st in states if st != "TN" and not read(st, "aux")]
    def label(f):
        n, st = names.get(f, (f, ""))
        return f"{n}, {st}" if st else n
    out = []
    for key, group in [("000", ours)] + [(c, {STATE + c}) for c in COUNTIES]:
        res, wrk, dest, orig = 0, 0, {}, {}
        same = 0
        for (h, w), n in flows.items():
            if h in group:
                res += n
                if w in group:
                    same += n
                else:
                    dest[w] = dest.get(w, 0) + n
            if w in group:
                wrk += n
                if h not in group:
                    orig[h] = orig.get(h, 0) + n
        top = lambda d: [{"fips": f, "name": label(f), "jobs": n, "in_region": f in ours}
                         for f, n in sorted(d.items(), key=lambda x: -x[1])[:10]]
        out.append({"fips": key, "county": "13-county region" if key == "000" else COUNTY_NAMES[key],
                    "residents_working": res, "jobs_here": wrk, "live_and_work": same,
                    "commute_out": res - same, "commute_in": wrk - same,
                    "work_destinations": top(dest), "worker_origins": top(orig)})
    return {"year": year, "missing_states": missing, "counties": out,
            "source": "https://lehd.ces.census.gov/data/#lodes"}


BPS_DIR = "https://www2.census.gov/econ/bps/County/"


def bps():
    """Census Building Permits Survey: new housing units authorized by county, yearly plus this year to date."""
    listing = get_bytes(BPS_DIR).decode("latin-1")
    annual = sorted({int(y) for y in re.findall(r"co(\d{4})a\.txt", listing)})[-11:]
    ytd = sorted(set(re.findall(r"co(\d{2})(\d{2})y\.txt", listing)))
    files = [(y, f"co{y}a.txt", "year") for y in annual]
    if ytd:
        yy, mm = ytd[-1]
        y = 2000 + int(yy)
        if y not in annual:
            files.append((y, f"co{yy}{mm}y.txt", "through " + calendar.month_name[int(mm)]))
    rows = []
    for y, name, period in files:
        for rec in csv.reader(io.StringIO(get_bytes(BPS_DIR + name).decode("latin-1"))):
            if len(rec) < 18 or rec[1].strip() != STATE or rec[2].strip() not in COUNTY_NAMES:
                continue
            n = lambda i: int(float(rec[i] or 0))
            rows.append({"year": y, "period": period, "fips": rec[2].strip(), "county": COUNTY_NAMES[rec[2].strip()],
                         "single_family": n(7), "multi_family": n(10) + n(13) + n(16),
                         "units": n(7) + n(10) + n(13) + n(16), "value": n(8) + n(11) + n(14) + n(17)})
    if not rows:
        raise RuntimeError("No Tennessee rows in the building permit files")
    return {"rows": rows, "source": BPS_DIR}


POPEST = "https://www2.census.gov/programs-surveys/popest/datasets/2020-{v}/counties/totals/co-est{v}-alldata.csv"


def popest():
    """Census population estimates (latest vintage): yearly population and the parts of change
    (births, deaths, people moving in from other U.S. places and from abroad)."""
    this = datetime.date.today().year
    for v in range(this, this - 4, -1):
        try:
            text = get_bytes(POPEST.format(v=v)).decode("latin-1")
        except urllib.error.HTTPError as e:
            if e.code == 404:
                continue
            raise
        if not text.startswith("SUMLEV"):
            continue
        rows = []
        for rec in csv.DictReader(io.StringIO(text)):
            if rec["STATE"] != STATE or (rec["COUNTY"] != "000" and rec["COUNTY"] not in COUNTY_NAMES):
                continue
            name = "Tennessee" if rec["COUNTY"] == "000" else COUNTY_NAMES[rec["COUNTY"]]
            for y in range(2020, v + 1):
                g = lambda k: int(rec[f"{k}{y}"]) if rec.get(f"{k}{y}", "").lstrip("-").isdigit() else None
                rows.append({"year": y, "fips": rec["COUNTY"], "county": name, "population": g("POPESTIMATE"),
                             "change": g("NPOPCHG"), "births": g("BIRTHS"), "deaths": g("DEATHS"),
                             "domestic_moves": g("DOMESTICMIG"), "international_moves": g("INTERNATIONALMIG")})
        return {"vintage": v, "rows": rows, "source": POPEST.format(v=v)}
    raise RuntimeError("No county population estimates file found")


AG_URL = "https://www.nass.usda.gov/sites/default/files/datasets/qs.census{y}.txt.gz"
AG_ITEMS = {
    "FARM OPERATIONS - NUMBER OF OPERATIONS": "farms",
    "FARM OPERATIONS - ACRES OPERATED": "acres",
    "AG LAND, CROPLAND - ACRES": "cropland_acres",
    "COMMODITY TOTALS - SALES, MEASURED IN $": "sales",
    "CROP TOTALS - SALES, MEASURED IN $": "crop_sales",
    "ANIMAL TOTALS, INCL PRODUCTS - SALES, MEASURED IN $": "animal_sales",
    "INCOME, NET CASH FARM, OF OPERATIONS - NET INCOME, MEASURED IN $": "net_cash_income",
    "PRODUCERS - NUMBER OF PRODUCERS": "producers",
    "PRODUCERS - AGE, AVG, MEASURED IN YEARS": "producer_age",
    "CATTLE, INCL CALVES - INVENTORY": "cattle",
    "COMMODITY TOTALS, INCL VALUE-ADDED, RETAIL, DIRECTLY MARKETED, HUMAN CONSUMPTION - SALES, MEASURED IN $": "direct_sales",
}
AG_PRODUCTS = {
    "GRAIN - SALES, MEASURED IN $": "Grains (corn, soybeans, wheat)",
    "FIELD CROPS, OTHER, INCL HAY - SALES, MEASURED IN $": "Hay and other field crops",
    "TOBACCO - SALES, MEASURED IN $": "Tobacco",
    "COTTON, LINT & SEED - SALES, MEASURED IN $": "Cotton",
    "VEGETABLE TOTALS, INCL SEEDS & TRANSPLANTS, IN THE OPEN - SALES, MEASURED IN $": "Vegetables",
    "FRUIT & TREE NUT TOTALS - SALES, MEASURED IN $": "Fruit and nuts",
    "HORTICULTURE TOTALS, (EXCL CUT TREES & VEGETABLE SEEDS & TRANSPLANTS) - SALES, MEASURED IN $": "Nursery and greenhouse",
    "CATTLE, INCL CALVES - SALES, MEASURED IN $": "Cattle and calves",
    "POULTRY TOTALS, INCL EGGS - SALES, MEASURED IN $": "Poultry and eggs",
    "MILK - SALES, MEASURED IN $": "Milk",
    "HOGS - SALES, MEASURED IN $": "Hogs",
    "SHEEP & GOATS TOTALS, INCL WOOL & MOHAIR & MILK - SALES, MEASURED IN $": "Sheep and goats",
    "EQUINE, (HORSES & PONIES) & (MULES & BURROS & DONKEYS) - SALES, MEASURED IN $": "Horses and mules",
}


def agcensus():
    """USDA Census of Agriculture (every five years): farms, land, sales and products by county.
    Only re-downloads when a newer census than the saved one is published."""
    have = None
    try:
        with open(os.path.join(DATA, "farms.json")) as f:
            have = json.load(f).get("year")
    except (OSError, ValueError):
        pass
    this = datetime.date.today().year
    for y in [y for y in range(this, 2016, -1) if y % 5 == 2]:
        if have and y <= have:
            print("Census of Agriculture unchanged (", have, ")")
            return None
        url = AG_URL.format(y=y)
        try:
            blob = get_bytes(url, timeout=900)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                continue
            raise
        if blob[:2] != b"\x1f\x8b":
            continue  # NASS answers a missing file with an HTML page
        import gzip
        rows = []
        with gzip.open(io.BytesIO(blob), "rt", encoding="latin-1") as fh:
            head = fh.readline().rstrip("\n").split("\t")
            ix = {k: i for i, k in enumerate(head)}
            for line in fh:
                p = line.rstrip("\n").split("\t")
                if p[ix["STATE_FIPS_CODE"]] != STATE or p[ix["DOMAIN_DESC"]] != "TOTAL":
                    continue
                lvl, cty = p[ix["AGG_LEVEL_DESC"]], p[ix["COUNTY_CODE"]]
                if not ((lvl == "COUNTY" and cty in COUNTY_NAMES) or lvl == "STATE"):
                    continue
                short = p[ix["SHORT_DESC"]]
                if short not in AG_ITEMS and short not in AG_PRODUCTS:
                    continue
                raw = p[ix["VALUE"]].strip().replace(",", "")
                try:
                    val = float(raw)
                except ValueError:
                    val = None  # (D) withheld to protect individual farms, (Z) less than half a unit
                fips = "000" if lvl == "STATE" else cty
                rows.append({"year": int(p[ix["YEAR"]]), "fips": fips,
                             "county": "Tennessee" if fips == "000" else COUNTY_NAMES[fips],
                             "item": AG_ITEMS.get(short) or "product", "product": AG_PRODUCTS.get(short),
                             "value": val, "withheld": raw == "(D)"})
        if not rows:
            raise RuntimeError("No Tennessee rows in the Census of Agriculture file")
        return {"year": y, "rows": rows, "source": "https://www.nass.usda.gov/publications/agcensus/" + str(y)}
    if have:
        return None
    raise RuntimeError("No Census of Agriculture file found")


def main():
    os.makedirs(DATA, exist_ok=True)
    errors = []
    today = datetime.date.today()
    year = today.year

    # Census ACS
    try:
        acs_year = latest_acs_year()
        for name, variables in (("acs_profile", ACS_PROFILE_VARS), ("acs_industry", ACS_INDUSTRY_VARS)):
            table = acs(acs_year, variables)
            write(name, {"results": table, "_citation": {"public_url": CENSUS_PAGE + f"&y={acs_year}",
                                                          "publisher": "U.S. Census Bureau"}})
    except Exception as e:
        acs_year = None
        errors.append(f"Census: {scrub(e)}")

    # Census ACS home internet: households, with a computer, with a broadband subscription
    if acs_year:
        try:
            v = "NAME,DP02_0152E,DP02_0153E,DP02_0154E,DP02_0154PE"
            write("broadband", {"year": acs_year, "counties": acs(acs_year, v),
                                "state": acs(acs_year, v, geo={"for": "state:" + STATE}),
                                "us": acs(acs_year, v, geo={"for": "us:1"})})
        except Exception as e:
            errors.append(f"Broadband: {scrub(e)}")

    # Census ACS work from home: workers 16+, worked from home, its margin of error, percent
    if acs_year:
        try:
            v = "NAME,DP03_0018E,DP03_0024E,DP03_0024M,DP03_0024PE"
            write("remote_work", {"year": acs_year, "counties": acs(acs_year, v),
                                  "state": acs(acs_year, v, geo={"for": "state:" + STATE}),
                                  "us": acs(acs_year, v, geo={"for": "us:1"})})
        except Exception as e:
            errors.append(f"Remote work: {scrub(e)}")

    # Census ACS history for headline trend lines (detailed tables, whose codes do not change between years):
    # population, per capita income, median home value, occupied housing units, median age.
    # These are the same estimates as the profile values the page shows for the latest year.
    if acs_year:
        try:
            v = "NAME,B01003_001E,B19301_001E,B25077_001E,B25003_001E,B01002_001E"
            hist = {}
            for y in range(acs_year - 5, acs_year + 1):
                try:
                    hist[str(y)] = acs(y, v, table="")
                except Exception as e:
                    if y == acs_year:
                        raise
            write("acs_history", {"years": hist, "_citation": {"public_url": "https://data.census.gov/table?q=B19301,B25077,B01002",
                                                             "publisher": "U.S. Census Bureau"}})
        except Exception as e:
            errors.append(f"ACS history: {scrub(e)}")

    # BLS LAUS: unemployment rate (03), unemployed (04), labor force (06)
    laus = [f"LAUCN{STATE}{c}00000000{m}" for m in ("03", "04", "06") for c in COUNTIES]
    try:
        write("laus", bls(laus, year - 1, year, latest_only=True))
    except Exception as e:
        errors.append(f"LAUS: {scrub(e)}")

    # BLS QCEW totals, two years: employees (1) and establishments (2), private, all industries
    trend = [f"ENU{STATE}{c}{t}0510" for t in ("1", "2") for c in COUNTIES]
    try:
        write("qcew_trend", bls(trend, year - 2, year, latest_only=False))
    except Exception as e:
        errors.append(f"QCEW trend: {scrub(e)}")

    # Five-year history for the trend lines: unemployed (04) and labor force (06), monthly
    hist = [f"LAUCN{STATE}{c}00000000{m}" for m in ("04", "06") for c in COUNTIES]
    try:
        write("laus_history", bls(hist, year - 5, year, latest_only=False))
    except Exception as e:
        errors.append(f"LAUS history: {scrub(e)}")

    # Five-year history of private businesses (2) and jobs (1), quarterly
    try:
        write("qcew_history", bls(trend, year - 5, year, latest_only=False))
    except Exception as e:
        errors.append(f"QCEW history: {scrub(e)}")

    # BLS QCEW by sector, latest: employees (1), establishments (2), total wages in thousands (3)
    ind = [f"ENU{STATE}{c}{t}05{s}" for t in ("1", "2", "3") for s in SECTORS for c in COUNTIES]
    for i in range(0, len(ind), 50):
        name = f"qcew_ind_{i // 50 + 1}"
        try:
            write(name, bls(ind[i:i + 50], year - 1, year, latest_only=True))
        except Exception as e:
            errors.append(f"{name}: {scrub(e)}")

    # BLS QCEW government jobs (federal 1, state 2, local 3), latest: employees, establishments, wages
    for t in ("1", "2", "3"):
        name = f"qcew_gov_{t}"
        try:
            write(name, bls([f"ENU{STATE}{c}{t}0{o}10" for o in ("1", "2", "3") for c in COUNTIES], year - 1, year, latest_only=True))
        except Exception as e:
            errors.append(f"{name}: {scrub(e)}")

    # Census BFS: new business applications by year
    try:
        write("bfs_apps", bfs())
    except Exception as e:
        errors.append(f"BFS: {scrub(e)}")

    # Census BFS: Tennessee applications by type, U.S. by industry
    try:
        tn, us = bfs_state()
        write("bfs_tn_types", tn)
        write("bfs_us_industry", us)
    except Exception as e:
        errors.append(f"BFS state: {scrub(e)}")

    # Census Nonemployer Statistics: self-employed businesses with no payroll
    try:
        write("nes", nes())
    except Exception as e:
        errors.append(f"Nonemployer: {scrub(e)}")

    # SBA 7(a) and 504 loans (big files; only re-downloaded when SBA posts a new quarter)
    try:
        loans = sba()
        if loans:
            write("sba_loans", loans)
    except Exception as e:
        errors.append(f"SBA loans: {scrub(e)}")

    # BEA county personal income and GDP
    try:
        write("bea", bea())
    except Exception as e:
        errors.append(f"BEA: {scrub(e)}")

    # Census LEHD commuting flows
    try:
        write("commuting", lodes())
    except Exception as e:
        errors.append(f"Commuting: {scrub(e)}")

    # Census building permits (new housing units)
    try:
        write("permits", bps())
    except Exception as e:
        errors.append(f"Permits: {scrub(e)}")

    # Census population estimates
    try:
        write("popest", popest())
    except Exception as e:
        errors.append(f"Population estimates: {scrub(e)}")

    # USDA Census of Agriculture (every five years)
    try:
        farms = agcensus()
        if farms:
            write("farms", farms)
    except Exception as e:
        errors.append(f"Census of Agriculture: {scrub(e)}")

    write("manifest", {"updated": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="minutes"),
                       "acs_year": acs_year, "errors": errors})
    if errors:
        print("Some datasets failed and kept their previous file:", *errors, sep="\n  ")
        sys.exit(1 if len(errors) >= 16 else 0)


if __name__ == "__main__":
    main()
