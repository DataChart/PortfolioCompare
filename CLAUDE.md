# CLAUDE.md

Public dashboard comparing agent-run paper portfolios. Read `README.md` for the layout and `SCHEMA.md` for the data format every strategy publishes.

- This repo only reads strategy data; never copy a strategy's data into git here. `scripts/collect.py` fetches it at build time.
- Strategy order in `strategies.json` fixes chart colors (`--s1`..`--s5` in `site/style.css`); append new strategies, never reorder.
- `samples/` is made-up data for testing, shown only with `?demo=1`. Regenerate with `scripts/make_samples.py`; never present it as real.
- Before any commit: `python3 -m unittest discover -s tests` must pass.
- Python 3 standard library only; the dashboard in `site/` is plain HTML/CSS/JS with no build step.
