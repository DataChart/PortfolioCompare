# Project: CS2 Case Portfolio (Portfolio Compare strategy id "cs2")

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
Repo name: CS2CasePortfolio
Schedule: every day, including weekends (the market never closes), at 9:00 pm US Eastern.
Universe: Counter-Strike 2 weapon cases tradeable on the Steam Community Market only. No skins, stickers, capsules or keys unless the strategy map argues for them and I approve.
Thesis to test: cases that leave the active drop pool get scarcer while demand from openers and collectors continues, so selected cases appreciate over months.
Pricing rules (the strategy map may tighten these, not loosen them):
- Buy fill = the lowest current sell listing on the Steam Community Market at run time (what a buyer would actually pay).
- Daily valuation = Steam's recent median sale price for the case.
- Sell fill = that median sale price. The proceeds are the price minus Steam's 15% total fee (5% Steam plus the 10% CS2 fee); record the fee in the trade's `fees`.
- Quantities are whole cases.
Liquidity: only cases with steady daily sales volume. Never buy or sell more than 5% of a case's typical daily volume in one trade, so the fill is believable.
Verification: confirm Steam prices on a second site that tracks Steam market prices (e.g. Pricempire, SteamAnalyst or CSFloat's Steam reference). Default tolerance 5%; justify any change in the map.
Minimum hold: 7 days. Steam places a trade hold on newly bought items, and a round trip already costs about 15%.
Risks for the analyst to watch: Valve changing the drop pool or case rules, game update notes, and market-wide spikes around operations and majors. Steam Wallet funds can't be withdrawn as cash; note this caveat on the dashboard pitch.
