#!/usr/bin/env python3
"""Pull the latest NOVA blog posts for the dashboard footer.

Reads the NOVA website's RSS feed, keeps the posts that relate to what the
dashboard measures (businesses, startups, jobs, funding, the region), saves a
small black-and-white-ready thumbnail for each one under data/blog/, and writes
data/blog.json. Runs daily from .github/workflows/update-blog.yml.

If the feed can't be reached, the last good data/blog.json is kept.
"""
import email.utils
import hashlib
import html
import io
import json
import os
import re
import sys
import urllib.request

SITE = os.environ.get("NOVA_SITE", "https://www.novaec.org")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "blog.json")
IMG_DIR = os.path.join(ROOT, "data", "blog")
UA = "Mozilla/5.0 (compatible; smtn-dashboard/1.0; +https://drknoxpj.github.io/nova-regional-dashboard/)"
KEEP = 12  # posts kept in blog.json

# Dashboard topics and the words that tie a post to them. They label each card
# and pick its "See the data" link; every post is eligible, newest first.
TOPICS = {
    "Data": r"\bmetrics?\b|\bdata\b|did you know|\bnumbers?\b|\b\d{1,3},\d{3}\b|statistic",
    "Businesses": r"private business|small business|\bbusinesses\b|\bemployers?\b|\bjobs?\b|workforce",
    "Startups": r"start-?ups?|pitch|founders?|launch ?tn|launch tennessee|new business|idea to",
    "Funding": r"grants?|funding|loans?|investors?|capital",
    "Region": r"southern middle (tn|tennessee)|rural|\bregion(al)?\b|pulaski|giles|maury|lawrence|lincoln|tullahoma",
    "Guides": r"start ?& ?grow|guide|chapters",
    "RFE": r"rural frontier|\brfe\b",
}


MAX_BYTES = 15 * 1024 * 1024  # refuse anything larger (pages, feed, images)


def get(url, timeout=30):
    if not url.startswith("https://"):
        raise ValueError("only https URLs are fetched")
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        blob = r.read(MAX_BYTES + 1)
    if len(blob) > MAX_BYTES:
        raise ValueError("response too large")
    return blob


def text(s):
    s = re.sub(r"<!\[CDATA\[|\]\]>", "", s or "")
    s = re.sub(r"<h1[^>]*>.*?</h1>", " ", s, flags=re.S)
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", html.unescape(html.unescape(s))).strip()


def summary(s, n=170):
    s = text(s)
    # drop photo credits and bylines that open many posts
    s = re.sub(r"^((Photo|Illustration|Image)( credit)?:[^.]*\.\s*([^.]{0,90}\.\s*)?|By [^,]{2,60},[^.]{0,80}\s+)", "", s)
    if len(s) <= n:
        return s
    cut = s[:n].rsplit(" ", 1)[0].rstrip(",;:–-")
    return cut + "…"


def thumb(url, key):
    """Save a 640px-wide WebP copy so the page never loads outside images."""
    name = key + ".webp"
    path = os.path.join(IMG_DIR, name)
    if os.path.exists(path):
        return "blog/" + name
    try:
        from PIL import Image
        Image.MAX_IMAGE_PIXELS = 40_000_000  # refuse decompression bombs
        try:
            blob = get(url, 60)
        except Exception:
            # i0.wp.com is a resizing mirror of novaec.org; try the original
            m = re.match(r"https://i\d\.wp\.com/(novaec\.org/[^?]+)", url)
            if not m:
                raise
            blob = get("https://" + m.group(1), 60)
        im = Image.open(io.BytesIO(blob))
        im = im.convert("RGB")
        im.thumbnail((640, 640))
        os.makedirs(IMG_DIR, exist_ok=True)
        im.save(path, "WEBP", quality=78)
        return "blog/" + name
    except Exception as e:  # missing image is fine; the card shows the logo pattern
        print("  image skipped:", url, e)
        return ""


def main():
    try:
        rss = get(SITE + "/rss.xml").decode("utf-8", "replace")
    except Exception as e:
        print("Feed unreachable, keeping last blog.json:", e)
        return 0
    posts = []
    for it in re.findall(r"<item>(.*?)</item>", rss, re.S):
        def tag(t):
            m = re.search(r"<%s>(.*?)</%s>" % (t, t), it, re.S)
            return m.group(1) if m else ""
        title = text(tag("title"))
        link = text(tag("link"))
        # accept the site with or without www (the site moved to www on 2027-01-01)
        if not re.match(r"https://(www\.)?novaec\.org/blog/", link) and not link.startswith(SITE + "/blog/"):
            continue
        body = tag("description") + " " + tag("content:encoded")
        hay = (title + " " + text(body)).lower()
        hits, score = [], 0
        for name, pat in TOPICS.items():
            n = len(re.findall(pat, hay))
            if n:
                in_title = bool(re.search(pat, title.lower()))
                hits.append((in_title, n, name))
                score += min(n, 5) + (3 if in_title else 0)
        # strongest topic first: one named in the title, then the most mentions
        topics = [h[2] for h in sorted(hits, key=lambda h: (h[0], h[1]), reverse=True)]
        d = email.utils.parsedate_to_datetime(tag("pubDate")) if tag("pubDate") else None
        posts.append({"title": title, "url": link, "date": d.strftime("%Y-%m-%d") if d else "",
                      "summary": summary(body), "topics": topics, "score": score})
    if not posts:
        print("Feed had no matching posts, keeping last blog.json")
        return 0
    # newest posts first; topics only set the card's label and "See the data" link
    posts.sort(key=lambda p: p["date"], reverse=True)
    posts = posts[:KEEP]
    for p in posts:
        img = ""
        try:
            page = get(p["url"]).decode("utf-8", "replace")
            m = re.search(r'property="og:image" content="([^"]+)"', page)
            if m:
                key = re.sub(r"[^a-z0-9-]", "", p["url"].rsplit("/", 1)[-1].lower())[:60]
                key += "-" + hashlib.sha1(m.group(1).encode()).hexdigest()[:6]
                img = thumb(html.unescape(m.group(1)), key)
        except Exception as e:
            print("  page skipped:", p["url"], e)
        p["image"] = img
    posts.sort(key=lambda p: p["date"], reverse=True)
    # drop thumbnails no longer used
    used = {p["image"].split("/")[-1] for p in posts if p["image"]}
    if os.path.isdir(IMG_DIR):
        for f in os.listdir(IMG_DIR):
            if f not in used:
                os.remove(os.path.join(IMG_DIR, f))
    out = {"source": SITE + "/blog", "feed": SITE + "/rss.xml", "posts": posts}
    old = None
    if os.path.exists(OUT):
        with open(OUT) as f:
            old = json.load(f)
    if old and old.get("posts") == posts:
        print("Blog posts unchanged")
        return 0
    with open(OUT, "w") as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
        f.write("\n")
    print("Wrote", len(posts), "posts to data/blog.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
