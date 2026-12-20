# CS2 Case Portfolio: strategy map (DRAFT, awaiting approval)

Strategy id `cs2` · repo `CS2CasePortfolio` · paper trading from $10,000 · drafted 2026-12-20

## 1. What the market looks like now (Dec 2026)
- **Case prices have been falling all year.** Trackers put Steam case prices down roughly 40 to 70%
  from the April 2026 peak, with cases still in the drop pool down most (Kilowatt and Revolution
  about 77 to 80%). Kilowatt sold for about $0.05 in mid-December while the retired Chroma 3 Case
  was about $2.28.
- **Supply rules changed.** Valve reportedly ended the rare drop pool around December 2025 or
  January 2026, so 35+ older cases no longer drop at all. Only about five containers drop each week:
  Kilowatt, Revolution and Dreams & Nightmares plus Dead Hand and Genesis Terminals in most lists.
  Trackers disagree on Recoil and Fracture, and Valve does not publish the list.
- **Other pressures:** trade-up changes made knives and gloves easier to get, which cut the value of
  opening cases; Terminal drops added new glove finishes; bans of drop-farming accounts cut new supply.
- **Steam rules that matter:** sales pay 15% (5% Steam fee plus 10% CS2 fee, each at least $0.01, so
  the cheapest possible sale is $0.03 and nets $0.01). Received CS2 items carry 7-day Trade
  Protection. Steam Wallet money can't be withdrawn as cash.

**So the plain thesis, "buy retired cases and wait", has lost money all year.** This map keeps
the scarcity idea but only acts on it when prices confirm it, and is allowed to sit in cash.

## 2. Thesis
Cases that no longer drop can only shrink in supply, because every case opened is gone for good.
When opening demand holds up, their prices should stop falling and recover before cases that are
still dropping. We buy **retired cases whose prices have stopped falling**, never cases still in
the drop pool, and we hold cash while the whole market is falling.

## 3. Universe
- CS2 weapon cases listed on the Steam Community Market that are **not** in the current weekly drop
  pool. The pool is checked against at least two trackers every week, and any case either tracker
  shows as active is excluded.
- **Price at least $0.50.** Below that, the one-cent price steps and fee floors make a realistic
  fill impossible to model (a one-cent move on a $0.05 case is 20%).
- Steady trading: at least 200 sales in the last 24 hours, and a 30-day sales history.
- Not allowed: active-pool cases, Terminals, skins, stickers, capsules, keys, souvenir packages.

## 4. Prices: how fills and values are set
All figures come from the Steam Community Market's price overview for the case at run time:
lowest current listing, recent median sale price, and 24-hour volume.

| Use | Rule |
|---|---|
| **Buy fill** | The **higher** of the lowest listing and the median sale price. A real buyer of hundreds of cases empties the cheapest listings, so we never assume the very cheapest price. |
| **Daily valuation** | The median sale price (before fees, as SCHEMA.md requires). |
| **Sell fill** | The median sale price. Proceeds = the median minus Steam's fees, worked out per case the way Steam does it: 5% Steam fee and 10% CS2 fee, each rounded and each at least $0.01. Recorded in the trade's `fees` as `steam` and `game`. |
| **Units** | Whole cases. |
| **Size limit per trade** | At most **10% of the case's 24-hour volume**. A larger position is built over several days, which the one-buy-a-day limit does anyway. |

**Verification:** the fact checker confirms each median from a different source that tracks Steam
prices (SteamAnalyst, TastyRock, Pricempire's Steam column or similar), within **5%**. It also
confirms that a bought case is not in the drop pool on the trade date.

**Second number on the dashboard:** the scorecard also reports **net liquidation value**, meaning
what the holdings would fetch after the 15% fees. Value on the dashboard follows SCHEMA.md (before
fees), and the fees are charged when a case is sold.

## 5. When to buy
All of these must be true, with the numbers in the rationale:
1. **Retired:** not in the drop pool, per two trackers.
2. **Prices have stopped falling:** the 7-day average median is above the 30-day average, and today's
   median is no more than 25% below the 90-day high. Never buy a case making new 30-day lows.
3. **Demand holds:** 24-hour volume is at or above its 30-day average, so people are still buying
   and opening it.
4. **Room to recover:** at least 20% expected upside, reasoned from the case's 2025 to 2026 price
   history and how comparable retired cases behaved. Anything less doesn't beat the 15% round-trip fee.

**The market filter** decides how much cash can be invested. An equal-weight index of the 20
most-traded retired cases is tracked every day (see section 8):
- If the index is below its 30-day average, total holdings stay at or below **40%** of the portfolio.
- If it's above, holdings can go up to **90%**.

## 6. When to sell
At most one sale a day; when more than one rule fires, the biggest loss goes first.
- **Stop:** the median is 25% below the average cost.
- **Trailing stop:** once a case is up 30%, sell if it falls 20% from its highest median since buying.
- **Thesis break:** Valve puts the case back in the drop pool, announces changes to case drops or
  trade-ups, or the case's volume drops below half its 30-day average for 5 days running.
- **Time limit:** after 90 days, a case that trails the retired-case index by more than 10 points
  gets reviewed by the analyst, who either writes down a reason to keep it or sells it.
- **Minimum hold: 7 days** (Trade Protection), unless a stop or thesis break fires. Even then, sell
  only if Steam would allow the sale.

## 7. Position sizes
- 4 to 8 cases when fully invested; at most **20%** of the portfolio in one case at cost and **25%** at
  market value (trim above 25%).
- **First day:** the one-time opening allocation allows up to 8 buys, but given the falling market,
  day one invests **no more than 40%** of the cash, split across the cases that pass section 5.
  The rest goes in later, one buy a day, as the market filter allows.
- Cash has no minimum and no maximum, but the analyst reports each week what cash cost or saved
  compared with the retired-case index.

## 8. Benchmarks and target
- **S&P 500:** recorded on US trading days, the line every strategy is compared against on the
  dashboard.
- **Retired-case index:** an equal-weight index of the 20 most-traded retired cases, at $0.50 or
  more, valued at Steam medians and started at the first run's value. It's recorded every day in
  `data/case_index.json` and reported by the scorecard. It answers the real question: did the
  picks and the cash timing beat simply holding the market?
- **2027 target: +10% total return after all fees**, and at least 10 points ahead of the
  retired-case index. It's modest because the market is falling and every round trip costs 15%.

## 9. Daily run (9:00 pm US Eastern, every day)
Same three agents as the stock project:
1. **Analyst:** scorecard (return vs the S&P 500 and the case index, market filter state, stops,
   cash, fees, net liquidation value). Checks the drop pool weekly, reads CS2 update notes and Steam
   news, and updates `data/strategy.md`.
2. **Research:** applies sections 5 to 7, makes at most one buy and one sell, values every holding,
   and records the case index and, on trading days, the S&P 500 close.
3. **Fact checker:** a fresh subagent that re-verifies every price and the drop-pool status from
   different sources, replays the ledger, and clears or rejects. A rejected price discards that
   day's trades and redoes them.

## 10. Risks and what would make this fail
- **Valve:** it can change drop pools, trade-ups or case contents overnight. This is the biggest
  risk and can't be hedged; the thesis-break rule exits, and sizes cap the damage.
- **The fall continues:** the market filter and cash are the defense. If the index keeps falling all
  of 2027, success means losing far less than the index.
- **Data:** price history comes from third parties. Every price is checked against a second
  source, and the run skips the day if Steam's data can't be read.
- **Realism:** a paper fill assumes we could have traded that size at that price. The volume cap
  and the conservative buy price are there to keep that honest.
- **Not cash:** real Steam proceeds would sit in a Steam Wallet. The dashboard pitch says so.

## 11. Build notes for the project
- Network: the project's environment must allow `steamcommunity.com` (price overview) and the
  verification site(s) chosen. Ask the owner to allow them; don't work around it.
- The engine needs Steam's per-unit fee math, whole units, the market-filter cap, the per-trade volume
  cap and the 7-day minimum hold, each with tests.
- Publish per PortfolioCompare SCHEMA.md with `asset`/`quantity`, `fees` per trade and `fees.summary`
  in settings.

## Sources (researched 2026-12-20)
- Drop pool: [SteamDB drop pool](https://steamdb.com/en/skins/cs2/drop-pool), [cs2.io](https://cs2.io/en/skins/drop-pool), [lis-skins](https://lis-skins.com/blog/which-cases-can-drop-in-cs2/), [skin.land on the rare pool](https://skin.land/blog/cs2-rare-drop-pool-explained/), [cs2central](https://cs2central.gg/blog/cs2-rare-cases-removed-from-drops/), [gearfps](https://www.gearfps.com/guides/cs2-weekly-drop-pool-cases)
- Prices: [TalkEsport on the 2026 decline](https://www.talkesport.com/news/cs2/cs2-skin-market-crash-2026-steam-market-data-reasons-valve/), [SteamDB investment guide](https://www.steamdb.com/en/articles/cs2-skin-investment-guide-2026), [daddyskins](https://daddyskins.com/blog/cs-case-guides/why-cs2-case-prices-are-falling/), [skinvs July 2026](https://www.skinvs.com/articles/cs2-case-market-recovery-data-july-2026), [Protos](https://protos.com/cs2-item-market-cap-falls-by-almost-half-in-a-year/), [Hotspawn](https://www.hotspawn.com/counter-strike/news/why-are-cs2-skin-prices-going-down-january-2026)
- Fees and holds: [Steam Support on market fees](https://help.steampowered.com/faqs/view/61F0-72B7-9A18-C70B), [Steam forum on the $0.03 minimum](https://steamcommunity.com/discussions/forum/10/135509472111602476), [CS.MONEY on Trade Protection](https://cs.money/faq/trade-protection/), [PC Gamer on Trade Protection](https://www.pcgamer.com/games/fps/steam-will-let-you-reverse-your-last-7-days-of-cs2-and-soon-other-trades-if-you-accidentally-swap-your-usd10-000-ak-47-for-some-magic-beans)
- Price data: [SteamAnalyst API](https://www.steamanalyst.com/developers/docs), [Pricempire API](https://pricempire.com/api), [TastyRock](https://mcpservers.org/servers/tastyrock-com-projects-marketplace-api)
