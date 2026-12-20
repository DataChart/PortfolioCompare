# Strategy data format (schema version 1)

Every strategy repo publishes the same six files on its default branch. The dashboard
collects them from each repo listed as `live` in `strategies.json`; strategy repos never
write to this repo. The format is the one the Agent Stock Portfolio already uses, so that
repo needs no changes. Newer strategies may use the generic field names marked *(generic)*.

| File | Required | What it holds |
|---|---|---|
| `data/portfolio.json` | yes | Current cash, holdings and returns |
| `data/history.json` | yes | One valuation per day, which draws the charts |
| `data/ledger.json` | yes | Append-only transaction log |
| `config/settings.json` | yes | Starting cash, fee model, repo URL |
| `data/benchmark.json` | no | A benchmark index close per day |
| `data/strategy.md` | no | The analyst's current guidance (markdown) |

A repo can keep these at other paths by adding `"files": {...}` to its entry in
`strategies.json`, using the same keys as `default_files`.

## Rules every strategy follows
- **Paper trading** from **$10,000** in USD, no margin or shorts.
- **All costs are in the numbers.** Every buy and sell records what it really costs to
  trade that asset: marketplace seller fees, shipping, grading, commission, slippage.
  A strategy must not show a value it could not sell for, so `history.json` values
  holdings at the price a sale would receive *before* fees, and fees are charged on the
  sale itself.
- **Every price has a source URL** and a timestamp, and a fact-check agent re-verifies it
  from a different source before the trade is marked `cleared`.
- The ledger is append-only and hash-chained (`prev_hash` → `hash`).

## `data/portfolio.json`
```json
{
  "as_of": "2026-12-18",
  "starting_cash": 10000.0,
  "cash": 357.21,
  "holdings_value": 9036.73,
  "total_value": 9393.94,
  "return_pct": -6.06,
  "realized_pl": -646.75,
  "fees_paid": 2.8,
  "trade_count": 28,
  "positions": [
    { "ticker": "QQQ", "shares": 3.9631, "cost_basis": 2637.65, "avg_cost": 665.55,
      "last_price": 677.9, "market_value": 2686.59, "unrealized_pl": 48.94, "unrealized_pl_pct": 1.86 }
  ]
}
```
*(generic)* a position may use `asset` for `ticker` and `quantity` for `shares`.

## `data/history.json`
```json
{ "snapshots": [
  { "date": "2026-10-12", "cash": 214.37, "holdings_value": 9785.11, "total_value": 9999.48,
    "return_pct": -0.01,
    "prices": { "META": { "price": 742.96, "source": "https://…", "timestamp": "…", "shares": 4.0325 } },
    "fact_check": { "status": "cleared" } }
] }
```
One snapshot per valuation day, oldest first. Markets that trade every day (CS2 cases,
cards) snapshot every day; stock strategies snapshot each trading day.

## `data/ledger.json`
```json
{ "transactions": [
  { "id": "T0001", "date": "2026-10-12", "action": "BUY", "ticker": "META", "shares": 4.0325,
    "quote_price": 742.96, "price_source": "https://…", "price_timestamp": "2026-10-12T20:00:00Z",
    "exec_price": 742.96, "gross": 2995.99, "commission": 0.1, "slippage_cost": 0.0,
    "cash_delta": -2996.09, "cash_after": 7003.91, "realized_pl": null,
    "rationale": "Why the agent made the trade.",
    "prev_hash": "000…", "hash": "2b81…",
    "fact_check": { "status": "cleared", "checked_at": "…", "verified_price": 742.96,
                    "verified_source": "https://…", "price_diff_pct": 0.0, "checks": ["…"] } }
] }
```
- `action` is `BUY` or `SELL`; `cash_delta` is negative for buys.
- `fact_check.status` is `cleared`, `flagged`, or anything else for pending.
- *(generic)* `asset` for `ticker`, `quantity` for `shares`, and `fees` (an object of named
  costs, e.g. `{"marketplace": 1.73, "shipping": 4.50}`) alongside or in place of
  `commission`/`slippage_cost`.

## `config/settings.json`
Needs `starting_cash` and `repo_url`. The fee model is shown on the dashboard from
`fees.summary` (one sentence, *(generic)*) or, failing that, the stock portfolio's
`fees.schedule` entries.

## `data/benchmark.json`
```json
{ "index": "S&P 500", "closes": [ { "date": "2026-10-12", "close": 7807.24, "source": "https://…" } ] }
```
The comparison view uses the benchmark of the strategy named in
`strategies.json` → `comparison_benchmark`, so every strategy is measured against the
same S&P 500 line. A strategy's own view uses its own benchmark if it has one.
