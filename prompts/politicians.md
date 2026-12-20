# Project: Politician & Celebrity Index (Portfolio Compare strategy id "politicians")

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
2. Build. Once I approve, ask me to create the public GitHub repo named below. Adapt the template: settings, fee model, engine, agents, runbook, scorecard, tests, CI audit, and a Pages workflow using Source: GitHub Actions. Publish data exactly as PortfolioCompare's SCHEMA.md describes. Run the tests and a full dry run before the first real run.
3. Schedule. Set up the daily scheduled task, run the first real day, and tell me when it is on main so the dashboard can switch this strategy to live.

## This strategy
Repo name: PoliticianIndexPortfolio
Schedule: each US trading day after the 4:00 pm Eastern close (skip weekends and NYSE holidays), like the stock project.
Universe: US-listed stocks and ETFs, including ETFs that track politicians' trades (e.g. NANC, KRUZ). Same fee model as the stock project: $0.10 per trade, filled at the day's closing price; fractional shares allowed.
Signals: legally required public disclosures only.
- Members of Congress: periodic transaction reports from the House Clerk and Senate eFD, or aggregators of them (Capitol Trades, Quiver Quantitative and similar). Cite the official filing whenever possible.
- Other public figures: the map proposes who counts as a "celebrity" investor and from which disclosure (e.g. SEC Form 4 insider filings, 13F holdings of well-known investors), and I approve the list.
No look-ahead: act only on disclosures that were public before today's close, and fill at today's close. Every rationale names the person, the filing date and the trade date. Disclosures can lag trades by up to 45 days; the analyst tracks how much that lag costs.
The strategy map decides: whom to follow and why (track record, committee relevance), minimum disclosed trade size, sizing, whether an ETF like NANC/KRUZ is the core, and exits (following their sells, time limits, stops).
Verification: closing prices within 1% from a second source, as in the template. The fact checker also confirms that each cited disclosure exists and says what the rationale claims.
