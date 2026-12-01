# cbBTC Trend Bot

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/hitomiinaraa/btc-race-24h-20261201-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/hitomiinaraa/btc-race-24h-20261201-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

This bot trades CBBTC on one-minute bars with a trend entry, a trailing exit, and a small late probe trade when no order has filled yet. It waits for price to sit above the slower EMA while the faster EMA is also above it, checks that the slow EMA is rising, and asks for a near-breakout against the prior hour of closes before buying. The size is kept below full equity so fees, slippage, and price impact do not consume the whole move.

While holding, the bot tracks the highest close since entry and leaves when the pullback from that peak is large enough, when the loss from entry reaches its limit, or when the short trend rolls over with a weak trailing return. The probe trade is smaller and exits sooner: it is only there to give the bot a measured trade late in the window if the stricter trend setup never appeared.

## Run it

Use Node 22:

```sh
node main.ts
```

Bounty: https://make.fun/bounty/btc-race-24h-20261201-1800
