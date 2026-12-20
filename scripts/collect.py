#!/usr/bin/env python3
"""Collect each live strategy's published data into the site folder.

For every strategy in strategies.json with status "live" and a repo, download its files
(see SCHEMA.md) from raw.githubusercontent.com into OUT/data/<id>/, check them, and write
OUT/data/manifest.json saying what was collected and whether it passed. Strategies never
push to this repo; this script only reads public files.

    python3 scripts/collect.py _site            # fetch from GitHub
    python3 scripts/collect.py _site --local stocks=../agentstockportfolio   # use a checkout

Python 3 standard library only.
"""
import argparse
import datetime as dt
import json
import pathlib
import shutil
import sys
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
REQUIRED = ("portfolio", "history", "ledger", "settings")
TOLERANCE = 0.02  # dollars of rounding allowed when sums are re-added


def load_registry():
    return json.loads((ROOT / "strategies.json").read_text())


def fetch(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": "portfolio-compare-collector"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def check(files):
    """Return a list of problems with one strategy's parsed files (empty when fine)."""
    problems = []
    p, h, l, s = (files.get(k) for k in REQUIRED)
    for key in REQUIRED:
        if files.get(key) is None:
            problems.append(f"missing {key}")
    if problems:
        return problems
    for key in ("as_of", "starting_cash", "cash", "holdings_value", "total_value", "positions"):
        if key not in p:
            problems.append(f"portfolio.json has no {key}")
    snaps = h.get("snapshots")
    if not isinstance(snaps, list):
        problems.append("history.json has no snapshots list")
        snaps = []
    if not isinstance(l.get("transactions"), list):
        problems.append("ledger.json has no transactions list")
    if "starting_cash" not in s:
        problems.append("settings.json has no starting_cash")
    if problems:
        return problems
    if abs(p["cash"] + p["holdings_value"] - p["total_value"]) > TOLERANCE:
        problems.append("portfolio cash + holdings does not equal total value")
    held = sum(x.get("market_value", 0) for x in p["positions"])
    if abs(held - p["holdings_value"]) > TOLERANCE * max(1, len(p["positions"])):
        problems.append("positions do not add up to holdings value")
    dates = [x.get("date") for x in snaps]
    if dates != sorted(dates) or len(set(dates)) != len(dates):
        problems.append("history snapshots are not in date order without repeats")
    if snaps and snaps[-1].get("date") == p["as_of"] and abs(snaps[-1]["total_value"] - p["total_value"]) > TOLERANCE:
        problems.append("latest snapshot disagrees with portfolio total")
    prev = None
    for t in l["transactions"]:
        if prev is not None and t.get("prev_hash") != prev:
            problems.append(f"ledger hash chain breaks at {t.get('id')}")
            break
        prev = t.get("hash")
    return problems


def collect_one(entry, file_map, out_dir, local=None):
    files, raw = {}, {}
    for key, rel in file_map.items():
        try:
            if local:
                path = pathlib.Path(local) / rel
                body = path.read_bytes() if path.exists() else None
            else:
                url = f"https://raw.githubusercontent.com/{entry['repo']}/{entry.get('branch', 'main')}/{rel}"
                body = fetch(url)
        except urllib.error.HTTPError as e:
            body = None
            if e.code != 404:
                raise
        if body is None:
            continue
        raw[key] = body
        files[key] = body.decode("utf-8") if key == "strategy" else json.loads(body)
    problems = check(files)
    if not problems:
        out_dir.mkdir(parents=True, exist_ok=True)
        for key, body in raw.items():
            name = pathlib.PurePosixPath(file_map[key]).name
            (out_dir / name).write_bytes(body)
    return {
        "status": "error" if problems else "ok",
        "problems": problems,
        "files": sorted(pathlib.PurePosixPath(file_map[k]).name for k in raw) if not problems else [],
        "as_of": (files.get("portfolio") or {}).get("as_of"),
    }


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("out", nargs="?", default="_site")
    ap.add_argument("--local", action="append", default=[], metavar="ID=PATH",
                    help="read a strategy from a local checkout instead of GitHub")
    args = ap.parse_args(argv)
    local = dict(x.split("=", 1) for x in args.local)
    reg = load_registry()
    out = pathlib.Path(args.out)
    data = out / "data"
    shutil.rmtree(data, ignore_errors=True)
    data.mkdir(parents=True)
    manifest = {"collected_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), "strategies": {}}
    failed = 0
    for entry in reg["strategies"]:
        sid = entry["id"]
        if entry.get("status") != "live" or not (entry.get("repo") or sid in local):
            manifest["strategies"][sid] = {"status": "planned"}
            continue
        file_map = {**reg["default_files"], **entry.get("files", {})}
        try:
            res = collect_one(entry, file_map, data / sid, local.get(sid))
        except (OSError, ValueError) as e:  # network failure or bad JSON
            res = {"status": "error", "problems": [f"could not read data: {e}"], "files": []}
        manifest["strategies"][sid] = res
        mark = "ok" if res["status"] == "ok" else "ERROR: " + "; ".join(res["problems"])
        print(f"{sid}: {mark}")
        failed += res["status"] != "ok"
    (data / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    # One bad strategy shows as an error card and the rest still publishes; fail only if all did.
    live = sum(1 for v in manifest["strategies"].values() if v["status"] != "planned")
    return 1 if live and failed == live else 0


if __name__ == "__main__":
    sys.exit(main())
