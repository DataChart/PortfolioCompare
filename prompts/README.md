# Strategy project prompts

Each file is the first message for one strategy's own Claude Code project. Paste it in whole: it is
self-contained. The project first writes a strategy map and waits for approval, then builds its repo
from the [AgentStockPortfolio](https://github.com/DataChart/AgentStockPortfolio) template, publishes
data in the format in [`../SCHEMA.md`](../SCHEMA.md), and runs once a day with at most one buy and
one sell.

| Prompt | Strategy id | Repo it creates | Runs |
|---|---|---|---|
| [`cs2.md`](cs2.md) | `cs2` | CS2CasePortfolio | Daily, 9:00 pm ET |
| [`pokemon.md`](pokemon.md) | `pokemon` | PokemonCardPortfolio | Daily, 9:00 pm ET |
| [`politicians.md`](politicians.md) | `politicians` | PoliticianIndexPortfolio | US trading days, after the close |
| [`cramer.md`](cramer.md) | `cramer` | CramerPortfolio | US trading days, after the close |

The "Shared rules" and "How to proceed" sections are the same in every prompt; change them in all
four together.
