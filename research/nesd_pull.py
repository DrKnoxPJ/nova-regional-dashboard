#!/usr/bin/env python3
"""One-time research pull (not used by the dashboard): Census NES-D nonemployer
businesses by owner sex for the U.S., Tennessee and every Tennessee county."""
import json, os, urllib.parse, urllib.request

KEY = os.environ.get("CENSUS_API_KEY", "")
OUT = "nesd_out"
os.makedirs(OUT, exist_ok=True)
log = []


def get(url, params):
    q = dict(params)
    if KEY:
        q["key"] = KEY
    full = url + "?" + urllib.parse.urlencode(q, safe=":*,")
    try:
        with urllib.request.urlopen(urllib.request.Request(full, headers={"User-Agent": "nesd-research"}), timeout=120) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(errors="replace")[:500]
    except Exception as e:
        return 0, str(e)[:500]


for year in (2024, 2023, 2022):
    for ds in ("absnesd", "absnesdo"):
        base = f"https://api.census.gov/data/{year}/{ds}"
        st, body = get(base + "/variables.json", {})
        if st != 200:
            log.append(f"{year} {ds}: variables HTTP {st}")
            continue
        names = set(json.loads(body)["variables"].keys())
        count = next((v for v in ("FIRMNOPD", "OWNNOPD", "FIRMPDEMP") if v in names), None)
        sexvar = next((v for v in ("SEX", "OWNER_SEX") if v in names), None)
        log.append(f"{year} {ds}: count={count} sex={sexvar} vars={sorted(v for v in names if v.isupper())[:60]}")
        if not count or not sexvar:
            continue
        fields = ["NAME", sexvar, count] + [v for v in ("FIRMPDEMP", "RCPNOPD") if v in names and v != count]
        filt = {}
        for k, tot in (("NAICS2022", "00"), ("ETH_GROUP", "001"), ("RACE_GROUP", "00"), ("VET_GROUP", "001"), ("LFO", "001"),
                       ("RCPSZFI", "001"), ("URSZFI", "001"), ("OWNER_ETH", "001"), ("OWNER_RACE", "00"), ("OWNER_VET", "001")):
            if k in names:
                filt[k] = tot
        for geo, extra in (("us", {"for": "us:*"}), ("state", {"for": "state:47"}), ("county", {"for": "county:*", "in": "state:47"})):
            st, body = get(base, {"get": ",".join(fields), **filt, **extra})
            log.append(f"  {geo} filters={filt}: HTTP {st} {'' if st == 200 else body[:300]}")
            if st == 200:
                with open(f"{OUT}/{year}_{ds}_{geo}.json", "w") as f:
                    f.write(body)
with open(f"{OUT}/log.txt", "w") as f:
    f.write("\n".join(log) + "\n")
print("\n".join(log))
