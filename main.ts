// Wait for momentum to confirm itself before risking capital on a move.
import { runBars } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const MIN_NOTIONAL = 1000000n;
const MAX_SLIPPAGE_BPS = 200;
const FAST_K = 2 / 21;
const SLOW_K = 2 / 61;

const closes: number[] = [];
const slowHistory: number[] = [];

let barsSeen = 0;
let filledCount = 0;
let emaFast = 0;
let emaSlow = 0;
let peakClose = 0;
let lastExitBar: number | null = null;
let lastExitPeak: number | null = null;
let probeActive = false;
let probeEntryBar = 0;
// A probe counts only once its buy actually fills, so this marker
// remembers an unconfirmed probe order until the market answers.
let probeOrderPending = false;

function closeAgo(barsBack: number): number | undefined {
  const index = closes.length - 1 - barsBack;
  return index >= 0 ? closes[index] : undefined;
}

function slowAgo(barsBack: number): number | undefined {
  const index = slowHistory.length - 1 - barsBack;
  return index >= 0 ? slowHistory[index] : undefined;
}

function previousHigh(count: number): number {
  let high = 0;
  const start = closes.length - 1 - count;
  for (let i = start; i < closes.length - 1; i++) {
    if (closes[i] > high) high = closes[i];
  }
  return high;
}

function smallerBigint(a: bigint, b: bigint): bigint {
  return a < b ? a : b;
}

await runBars({
  onBatch(state, batch) {
    for (const fill of batch.fills) {
      if (fill.status === 'filled') {
        filledCount++;
        if (fill.side === 'buy') {
          if (probeOrderPending) {
            probeActive = true;
            probeEntryBar = barsSeen;
            probeOrderPending = false;
          } else {
            probeActive = false;
          }
        } else if (fill.side === 'sell') {
          probeActive = false;
          probeOrderPending = false;
        }
      } else if (fill.status === 'rejected' && fill.side === 'buy') {
        probeOrderPending = false;
      }
    }

    const bar = batch.bars.find((item) => item.symbol === SYMBOL);
    if (!bar) return [];

    const symbolInfo = state.hello.symbols.find((item) => item.symbol === SYMBOL);
    if (!symbolInfo) return [];

    const close = Number(BigInt(bar.c)) / (10 ** symbolInfo.price_scale);
    closes.push(close);
    barsSeen++;

    if (closes.length === 1) {
      emaFast = close;
      emaSlow = close;
    } else {
      emaFast = close * FAST_K + emaFast * (1 - FAST_K);
      emaSlow = close * SLOW_K + emaSlow * (1 - SLOW_K);
    }
    slowHistory.push(emaSlow);

    const position = state.positions.get(SYMBOL);
    if (position && position.qty > 0n) {
      if (close > peakClose) peakClose = close;

      const entryPrice = Number(position.cost) / Number(position.qty) * 100;
      const drawdownBps = peakClose > 0 ? (peakClose - close) / peakClose * 10000 : 0;
      const lossBps = entryPrice > 0 ? (entryPrice - close) / entryPrice * 10000 : 0;
      const gainBps = -lossBps;
      const close60 = closeAgo(60);
      const ret60Bps = close60 === undefined ? undefined : (close / close60 - 1) * 10000;

      let shouldSell = false;
      if (probeActive) {
        const barsHeld = barsSeen - probeEntryBar;
        shouldSell = barsHeld >= 45 || gainBps >= 40 || lossBps >= 35 || drawdownBps >= 30;
      } else {
        shouldSell = drawdownBps >= 130 || lossBps >= 100 || (emaFast < emaSlow && ret60Bps !== undefined && ret60Bps < -25);
      }

      if (!shouldSell) return [];

      lastExitBar = barsSeen;
      lastExitPeak = peakClose;
      return [{ side: 'sell', symbol: SYMBOL, qty: position.qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }

    if (batch.seq >= 1395) return [];

    const cooledDown = lastExitBar === null || barsSeen - lastExitBar >= 25;
    if (closes.length >= 92 && cooledDown) {
      const close90 = closeAgo(90);
      const slow30 = slowAgo(30);
      if (close90 !== undefined && slow30 !== undefined) {
        const ret90 = close / close90 - 1;
        const breakout = close >= previousHigh(60) * 0.999;
        const reclaimed = lastExitPeak === null || close >= lastExitPeak * 0.999;
        if (close > emaSlow && emaFast > emaSlow && ret90 > 0.002 && emaSlow > slow30 && breakout && reclaimed) {
          const notional = smallerBigint(state.cash, state.equity * 80n / 100n);
          if (notional >= MIN_NOTIONAL) {
            peakClose = close;
            return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS }];
          }
        }
      }
    }

    if (filledCount === 0) {
      const close180 = closeAgo(180);
      const ret180 = close180 === undefined ? undefined : close / close180 - 1;
      let probePercent: bigint | null = null;
      if (barsSeen >= 1050 && ret180 !== undefined && ret180 > -0.02) {
        probePercent = 7n;
      } else if (barsSeen >= 1300) {
        probePercent = 5n;
      }

      if (probePercent !== null) {
        const notional = smallerBigint(state.cash, state.equity * probePercent / 100n);
        if (notional >= MIN_NOTIONAL) {
          probeOrderPending = true;
          peakClose = close;
          return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS }];
        }
      }
    }

    return [];
  },
});
