#!/usr/bin/env python3
"""Staging copy of the dashboard for review before it goes live.

  python scripts/stage.py stage    copy the working page (index.html, assets/) into staging/
  python scripts/stage.py promote  copy staging/ back to the live page

Staging is served at /staging/, reads the same data/ files as the live page,
and tells search engines not to index it.
"""
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STAGE = os.path.join(ROOT, "staging")
LIVE_ROBOTS = '<meta name="robots" content="index, follow, max-image-preview:large">'
STAGE_ROBOTS = '<meta name="robots" content="noindex, nofollow">'
BANNER = '<div class="smtn-staging-flag" style="background:#FF8200;color:#050505;text-align:center;font:600 14px/1.4 Helvetica,Arial,sans-serif;padding:8px">Staging preview for review. Not the live page.</div>'


def copy(src, dst, to_stage):
    if os.path.exists(os.path.join(dst, "assets")):
        shutil.rmtree(os.path.join(dst, "assets"))
    shutil.copytree(os.path.join(src, "assets"), os.path.join(dst, "assets"))
    with open(os.path.join(src, "index.html")) as f:
        html = f.read()
    if to_stage:
        html = html.replace(LIVE_ROBOTS, STAGE_ROBOTS).replace("<body>\n", "<body>\n" + BANNER + "\n", 1)
    else:
        html = html.replace(STAGE_ROBOTS, LIVE_ROBOTS).replace(BANNER + "\n", "")
    with open(os.path.join(dst, "index.html"), "w") as f:
        f.write(html)


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "stage":
        os.makedirs(STAGE, exist_ok=True)
        copy(ROOT, STAGE, True)
        print("Staged to staging/")
    elif cmd == "promote":
        copy(STAGE, ROOT, False)
        print("Promoted staging/ to the live page")
    else:
        sys.exit(__doc__)
