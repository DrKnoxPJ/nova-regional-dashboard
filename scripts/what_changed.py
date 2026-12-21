"""Plain-language list of what a data refresh changed.

  python scripts/what_changed.py OLD_COMMIT [NEW_COMMIT]

Compares data/*.json between two commits, ignoring fields that change on every
run (response times, timestamps, citations), and prints which sources have new
numbers plus the lines of summary.md (the key facts) that changed.
"""
import json
import subprocess
import sys

SKIP = {"responseTime", "updated", "message", "_citation", "date_accessed", "retrieved", "as_of_checked"}


def show(commit, path):
    try:
        return subprocess.check_output(["git", "show", f"{commit}:{path}"], stderr=subprocess.DEVNULL)
    except subprocess.CalledProcessError:
        return None


def strip(o):
    if isinstance(o, dict):
        return {k: strip(v) for k, v in o.items() if k not in SKIP}
    if isinstance(o, list):
        return [strip(x) for x in o]
    return o


def main():
    old = sys.argv[1]
    new = sys.argv[2] if len(sys.argv) > 2 else "HEAD"
    files = subprocess.check_output(["git", "diff", "--name-only", old, new, "--", "data/"]).decode().split()
    changed = []
    for f in files:
        if not f.endswith(".json"):
            continue
        a, b = show(old, f), show(new, f)
        if a is None or b is None:
            changed.append(f + (" (new file)" if a is None else " (removed)"))
            continue
        if strip(json.loads(a)) != strip(json.loads(b)):
            changed.append(f)
    print("Sources with new numbers:" if changed else "No source published new numbers.")
    for f in changed:
        print("  -", f)
    diff = subprocess.check_output(["git", "diff", "-U0", old, new, "--", "summary.md"]).decode().splitlines()
    facts = [l for l in diff if l[:1] in "+-" and not l.startswith(("+++", "---")) and "Data last checked" not in l]
    if facts:
        print("Key facts that changed (summary.md):")
        for l in facts:
            print("  " + l)


if __name__ == "__main__":
    main()
