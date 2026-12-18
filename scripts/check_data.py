"""Weekly error check for the dashboard data.

Runs after scripts/update.py. It looks at the freshly downloaded files in data/
and compares them with the last published copy (git HEAD), then writes a short
report to check_report.md.

Problems are sorted into three kinds:
  ERROR   - the data is broken or missing; the workflow will NOT publish it.
  WARNING - the data looks unusual (a big jump, a failed source); it is
            published, but a GitHub issue is opened so someone takes a look.
  NEW     - a source published a new year or period (good news, listed for info).

Exit code: 1 if there is any ERROR, otherwise 0. The file check_status.txt
holds "error", "warning", "new" or "ok" for the workflow to read.
"""
import json
import os
import subprocess
import sys
import datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
COUNTIES = ["003", "031", "051", "055", "081", "099", "101", "103", "117", "119", "127", "135", "181"]

errors, warnings, news = [], [], []


def load_new(name):
    path = os.path.join(DATA, name + ".json")
    if not os.path.exists(path):
        errors.append(f"`{name}.json` is missing.")
        return None
    try:
        with open(path) as f:
            d = json.load(f)
    except Exception as e:  # noqa: BLE001
        errors.append(f"`{name}.json` is not valid JSON ({e}).")
        return None
    if not d:
        errors.append(f"`{name}.json` is empty.")
        return None
    return d


def load_old(name):
    try:
        out = subprocess.run(["git", "show", f"HEAD:data/{name}.json"], cwd=ROOT, capture_output=True, check=True)
        return json.loads(out.stdout)
    except Exception:  # noqa: BLE001
        return None


def bls_latest(d):
    """{series_id: (year, period, value or None)} from a raw BLS response."""
    out = {}
    for s in (d or {}).get("Results", {}).get("series", []):
        rows = s.get("data") or []
        if not rows:
            out[s["seriesID"]] = None
            continue
        r = rows[0]
        try:
            v = float(r["value"])
        except (TypeError, ValueError):
            v = None
        out[s["seriesID"]] = (int(r["year"]), r["period"], v)
    return out


def jump(label, new, old, limit_pct, min_base=0):
    if new is None or old is None or old <= min_base:
        return
    ch = (new - old) / old * 100
    if abs(ch) > limit_pct:
        warnings.append(f"{label} moved {ch:+.1f}% ({old:,.0f} → {new:,.0f}) since the last published data. Check the source before trusting it.")



# ---------- Run problems reported by the downloader ----------
man = load_new("manifest") or {}
for e in man.get("errors", []):
    warnings.append(f"A source failed to download, so its last good copy was kept: {e}")

# ---------- BLS unemployment (LAUS) ----------
laus, laus_old = bls_latest(load_new("laus")), bls_latest(load_old("laus"))
if laus:
    def lv(d, c, m):
        r = d.get(f"LAUCN47{c}00000000{m}")
        return r[2] if r else None
    missing = [c for c in COUNTIES if lv(laus, c, "06") is None or lv(laus, c, "03") is None]
    if missing:
        errors.append(f"BLS unemployment data is missing for county FIPS {', '.join(missing)}.")
    for c in COUNTIES:
        r = lv(laus, c, "03")
        if r is not None and not 0 <= r <= 30:
            errors.append(f"Unemployment rate for county {c} is {r}%, which is not believable.")
    lf_new = sum(lv(laus, c, "06") or 0 for c in COUNTIES)
    lf_old = sum(lv(laus_old, c, "06") or 0 for c in COUNTIES) if laus_old else None
    jump("Regional labor force", lf_new, lf_old, 8)
    for c in COUNTIES:
        jump(f"Labor force in county {c}", lv(laus, c, "06"), lv(laus_old, c, "06") if laus_old else None, 15, 500)
    per_new = next((v[:2] for v in laus.values() if v), None)
    per_old = next((v[:2] for v in laus_old.values() if v), None) if laus_old else None
    if per_new and per_old and per_new != per_old:
        news.append(f"BLS unemployment now runs through {per_new[1]} {per_new[0]}.")
    if per_new:
        age = (datetime.date.today().year - per_new[0]) * 12 + datetime.date.today().month - int(per_new[1].lstrip("M") or 0)
        if age > 5:
            warnings.append(f"BLS unemployment data is {age} months old (latest {per_new[1]} {per_new[0]}). BLS may have changed something.")

# ---------- BLS businesses and jobs (QCEW) ----------
q, q_old = bls_latest(load_new("qcew_trend")), bls_latest(load_old("qcew_trend"))
if q:
    def qv(d, c, t):
        r = d.get(f"ENU47{c}{t}0510")
        return r[2] if r else None
    missing = [c for c in COUNTIES if qv(q, c, "2") is None]
    if len(missing) > 2:
        errors.append(f"BLS business counts are missing for {len(missing)} counties ({', '.join(missing)}).")
    for t, label in (("2", "businesses with payroll"), ("1", "private jobs")):
        jump(f"Regional {label}", sum(qv(q, c, t) or 0 for c in COUNTIES), sum(qv(q_old, c, t) or 0 for c in COUNTIES) if q_old else None, 10)
        for c in COUNTIES:
            jump(f"Private {label} in county {c}", qv(q, c, t), qv(q_old, c, t) if q_old else None, 25, 50)

# ---------- Census ACS ----------
acs = load_new("acs_profile")
if acs:
    rows = acs.get("results", [])[1:]
    if len(rows) != 13:
        errors.append(f"Census ACS profile has {len(rows)} counties instead of 13.")
if man.get("acs_year") and (load_old("manifest") or {}).get("acs_year") not in (None, man.get("acs_year")):
    news.append(f"Census ACS moved to the {man['acs_year'] - 4}–{man['acs_year']} five-year estimates.")

# ---------- Year-based sources: coverage, new years and big moves ----------
def yearly(name, rows_of, value_key, label, limit):
    new, old = load_new(name), load_old(name)
    if not new:
        return
    rows = [r for r in rows_of(new) if r.get("fips") in COUNTIES]
    if not rows:
        errors.append(f"{label}: no county rows found.")
        return
    y = max(r["year"] for r in rows)
    have = {r["fips"] for r in rows if r["year"] == y and r.get(value_key) is not None}
    if len(have) < 13:
        warnings.append(f"{label}: only {len(have)} of 13 counties have a value for {y}.")
    neg = [r for r in rows if r.get(value_key) is not None and r[value_key] < 0]
    if neg:
        errors.append(f"{label}: {len(neg)} negative values.")
    tot = sum(r[value_key] or 0 for r in rows if r["year"] == y)
    if old:
        orows = [r for r in rows_of(old) if r.get("fips") in COUNTIES]
        oy = max((r["year"] for r in orows), default=None)
        if oy is not None and y > oy:
            news.append(f"{label}: {y} data arrived.")
        prev_same = sum(r[value_key] or 0 for r in orows if r["year"] == y)
        if prev_same:
            jump(f"{label} for {y} (revised)", tot, prev_same, 5)
    prev_year = sum(r[value_key] or 0 for r in rows if r["year"] == y - 1)
    jump(f"{label}, {y} vs {y - 1}", tot, prev_year, limit)


yearly("popest", lambda d: d.get("rows", []), "population", "Census population estimates", 5)
yearly("bfs_apps", lambda d: d, "applications", "New business applications", 40)
yearly("nes", lambda d: [r for r in d if r.get("naics") == "00"], "businesses", "Self-employed businesses", 20)
yearly("permits", lambda d: [r for r in d.get("rows", []) if r.get("period", "year") == "year"], "units", "Building permits", 80)

# ---------- Files that must simply be there and sensible ----------
geo = load_new("geo")
if geo and len(geo.get("features", [])) != 13:
    errors.append(f"The county map file has {len(geo.get('features', []))} shapes instead of 13.")
for name in ("bea", "commuting", "sba_loans", "farms", "broadband", "remote_work", "tnecd_employers", "tnecd_facts",
             "laus_history", "qcew_history", "acs_industry", "qcew_gov_1", "qcew_gov_2", "qcew_gov_3"):
    load_new(name)
for name in ("broadband", "remote_work"):
    d = load_new(name)
    if d and len(d.get("counties", [])) != 14:
        errors.append(f"`{name}.json` has {len(d.get('counties', [])) - 1} counties instead of 13.")

# ---------- Report ----------
status = "error" if errors else "warning" if warnings else "new" if news else "ok"
lines = [f"Data check {datetime.date.today().isoformat()}: **{status.upper()}**", ""]
if errors:
    lines += ["### Errors (the new data was NOT published; the site keeps last week's data)", ""] + [f"- {e}" for e in errors] + [""]
if warnings:
    lines += ["### Warnings (" + ("also noticed" if errors else "published, but please look") + ")", ""] + [f"- {w}" for w in warnings] + [""]
if news:
    lines += ["### New data", ""] + [f"- {n}" for n in news] + [""]
if status == "ok":
    lines += ["All checks passed. No new years or periods this week.", ""]
lines += ["Site: https://drknoxpj.github.io/nova-regional-dashboard/"]
report = "\n".join(lines)
with open(os.path.join(ROOT, "check_report.md"), "w") as f:
    f.write(report + "\n")
with open(os.path.join(ROOT, "check_status.txt"), "w") as f:
    f.write(status)
print(report)
sys.exit(1 if errors else 0)
