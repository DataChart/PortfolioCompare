# Project: Pokémon Card Portfolio (Portfolio Compare strategy id "pokemon")

## Shared rules (identical across every Portfolio Compare strategy)
You are building, and then running every day, one strategy in Portfolio Compare: agent-run paper portfolios compared on a public dashboard.
- Reference repos (public; clone read-only):
  - https://github.com/DataChart/AgentStockPortfolio is the working template. Read its README, CLAUDE.md, agents/ (analyst, research, fact_checker, RUNBOOK), scripts/ (ledger engine, audit, scorecard), tests and CI. Copy the structure and adapt it; don't reinvent it.
  - https://github.com/DataChart/PortfolioCompare is the dashboard. Its SCHEMA.md is the data contract this repo must publish. Its strategies.json already lists this strategy's id.
- Paper trading only. Never place, bid, list or cancel a real order on any marketplace or brokerage, and never log in to one to transact.
- $10,000 starting cash in USD. No margin, shorts, leverage or borrowing.
- At most ONE BUY and ONE SELL per run day. Doing nothing is allowed. The one exception: a one-time opening allocation on the first run day, up to 8 buys, recorded in config/settings.json the way the template does it.
- One run per day on the schedule below, following agents/RUNBOOK.md: analyst, then research, then a fresh fact-check subagent. The run ends in one commit pushed to main.
- Every price has a source URL and a timestamp. The fact checker re-verifies every price from a DIFFERENT source within the tolerance in config/settings.json before a trade or snapshot is cleared. The ledger is append-only and hash-chained, and data files are never hand-edited.
- All real costs are in the numbers: marketplace fees, shipping, commission. Holdings are valued at what a sale would actually fetch before selling fees; fees are charged on the sale itself.
- Record the S&P 500 close on each US trading day as the benchmark.
- Trade rationales are public: plain language, saying what it is, why now, and what would make us sell.
- Python 3 standard library only. Any page is plain HTML/CSS/JS with no build step.

## How to proceed
1. Strategy map (stop here for my approval). Research the market and write a strategy map covering: thesis; asset universe; data and price sources (primary and verification); exact pricing rules for buys, sells and daily valuation; fee model; liquidity and sizing rules; entry and exit rules; minimum hold; risks and what the analyst monitors; a 2027 return target; and what would make the strategy fail. Show it to me and wait.
2. Build. Once I approve, ask me to create the public GitHub repo named below. Adapt the template: settings, fee model, engine (whole-unit quantities where noted), agents, runbook, scorecard, tests, CI audit, and a Pages workflow using Source: GitHub Actions. Publish data exactly as PortfolioCompare's SCHEMA.md describes, with the generic field names `asset`/`quantity` and a `fees` breakdown and `fees.summary` in settings. Run the tests and a full dry run before the first real run.
3. Schedule. Set up the daily scheduled task, run the first real day, and tell me when it is on main so the dashboard can switch this strategy to live.

## This strategy
Repo name: PokemonCardPortfolio
Schedule: every day, including weekends, at 9:00 pm US Eastern.
Universe, stable assets only:
- Graded Pokémon cards from PSA, BGS or CGC (the map sets a minimum grade).
- Factory-sealed product (booster boxes, Elite Trainer Boxes and similar) that is held sealed and never opened.
Not allowed: ungraded (raw) cards, opening packs or boxes, pre-orders, grading submissions, lots or bundles, and anything without a clear sales history.
"Stable" means: years of price history, steady sales every month, and moderate volatility. Avoid hype spikes, including sets in their first 90 days after release and items whose price recently jumped on one event.
Pricing rules: use the verifiable likeliest amounts, never asking prices or a single sale.
- Reference price = the median of the last 10 completed sales of the exact item, in the exact grade and by the exact grading company, from the last 30 days. If fewer than 10, use all sales in 30 days, with at least 5; with fewer than 5 the item can't be traded.
- Buy fill = the reference price plus the buyer's shipping and insurance.
- Sell fill = the reference price. Proceeds are after marketplace fees (use eBay's current seller fee for the category) and outbound shipping and insurance; record each in the trade's `fees`.
- Daily valuation = the current reference price. If no new sales have happened, carry the last one and say so in the snapshot.
- Quantities are whole units.
Sources: eBay sold listings, PriceCharting, 130point, TCGplayer sales history (sealed) and PSA auction prices realized. The fact checker recomputes the median from a different source. Default tolerance 7%, because medians differ between sites; justify the final number in the map.
Liquidity: at least 5 sales in 30 days, and never hold more units of an item than sold in the last 30 days.
Minimum hold: 30 days, because a round trip costs about 15 to 20% in fees and shipping.
