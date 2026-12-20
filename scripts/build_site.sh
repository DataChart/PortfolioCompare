#!/usr/bin/env bash
# Assemble the GitHub Pages site: the static dashboard, the registry, sample data and every
# live strategy's collected data. Extra arguments go to collect.py (e.g. --local stocks=PATH).
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-_site}"
shift || true
rm -rf "$OUT"
mkdir -p "$OUT"
cp -r site/. "$OUT/"
cp strategies.json SCHEMA.md "$OUT/"
cp -r samples "$OUT/samples"
python3 scripts/collect.py "$OUT" "$@"
touch "$OUT/.nojekyll"
echo "Built $OUT"
