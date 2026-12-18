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


def acs(year, variables, use_key=True):
    params = {"get": variables, "for": "county:" + ",".join(COUNTIES), "in": "state:" + STATE}
    key = os.environ.get("CENSUS_API_KEY", "").strip()
    if key and use_key:
        params["key"] = key
    url = f"https://api.census.gov/data/{year}/acs/acs5/profile?" + urllib.parse.urlencode(params, safe=",:")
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
        return acs(year, variables, use_key=False)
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

    write("manifest", {"updated": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="minutes"),
                       "acs_year": acs_year, "errors": errors})
    if errors:
        print("Some datasets failed and kept their previous file:", *errors, sep="\n  ")
        sys.exit(1 if len(errors) >= 16 else 0)


if __name__ == "__main__":
    main()
