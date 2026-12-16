import { DerivApi, MARKETS } from '../hooks/useCopilotEngine';

/** Moon Heist 1 rules, taken from the XML: DIGITUNDER, 1 tick. */
export const MOON_HEIST = { entry: { barrier: 9, winChance: 0.9 }, recovery: { barrier: 5, winChance: 0.5 }, recoveryMultiplier: 1.2 };

/** before_purchase branches. `random` is the 0-9 integer the XML draws each run. */
export function moonHeistDecision(loss: number, random: number): { barrier: 9 | 5; note?: string } {
  if (loss === 0 && random >= 1) return { barrier: 9, note: 'Now Trading Under 9' };
  if (loss >= 1 && random >= 6) return { barrier: 5, note: 'Now Trading Under 5' };
  if (loss >= 2 && random <= 4) return { barrier: 5, note: 'Still Trading Under 5' };
  return { barrier: loss >= 1 ? 5 : 9 };
}

/** after_purchase: next stake. On a loss the XML uses abs(last profit) * 1.2. */
export function moonHeistNextStake(won: boolean, winStake: number, lastProfit: number, mult = MOON_HEIST.recoveryMultiplier) {
  return won ? winStake : Number((Math.abs(lastProfit) * mult).toFixed(2));
}

export interface MarketReport {
  symbol: string;
  volatilityPct: number;      // stdev of tick-to-tick % change over the sample
  lastDigit: number;
  sample: number;
  underNineRate: number;      // observed share of digits < 9 (theory: 90%)
  underFiveRate: number;      // observed share of digits < 5 (theory: 50%)
  nines: number;              // count of digit 9, the losing digit for Under 9
}

/** Reads the last `count` real ticks per market from your authorized socket and ranks them. */
export async function scanMarkets(api: DerivApi, count = 100): Promise<MarketReport[]> {
  const reports = await Promise.all(MARKETS.map(async (symbol): Promise<MarketReport | null> => {
    const res = await api.send({ ticks_history: symbol, adjust_start_time: 1, count, end: 'latest', style: 'ticks' });
    if (res.error || !res.history?.prices?.length) return null;
    const prices: number[] = res.history.prices;
    const pip: number = res.pip_size ?? 2;
    const digits = prices.map((p) => Number(p.toFixed(pip).slice(-1)));
    const rets = prices.slice(1).map((p, i) => ((p - prices[i]) / prices[i]) * 100);
    const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
    const sd = Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / rets.length);
    const n = digits.length;
    return {
      symbol, volatilityPct: Number(sd.toFixed(4)), lastDigit: digits[n - 1], sample: n,
      underNineRate: digits.filter((d) => d < 9).length / n,
      underFiveRate: digits.filter((d) => d < 5).length / n,
      nines: digits.filter((d) => d === 9).length,
    };
  }));
  // Fewest recent 9s first, then lower volatility. This is a ranking of observed data, not a prediction:
  // each tick is independent, so Under 9 stays 90% on every market.
  return (reports.filter(Boolean) as MarketReport[]).sort((a, b) => a.nines - b.nines || a.volatilityPct - b.volatilityPct);
}
