import { useCallback, useEffect, useRef, useState } from 'react';

/** Adapter over your existing Deriv WebSocket + OAuth context (already authorized, Demo or Real). */
export interface DerivApi {
  loginid?: string;                                   // active account id, e.g. CR1234567
  isReal: boolean;                                    // true on a Real (CR...) account
  currency: string;                                   // active account currency, e.g. "USD"
  send: (req: Record<string, unknown>) => Promise<any>;
  /** Start a streaming request (ticks, proposal_open_contract). Resolve with an unsubscribe function. */
  subscribe: (req: Record<string, unknown>, onMessage: (msg: any) => void) => Promise<() => void>;
}

export type StrategyId = 'rotator' | 'under' | 'match5';
export type Status = 'IDLE' | 'SCANNING' | 'IN TRADE' | 'STOPPED';
type Step = { type: 'DIGITDIFF' | 'DIGITOVER' | 'DIGITUNDER' | 'DIGITMATCH'; barrier: number; label: string };

export const MARKETS = ['R_10', 'R_25', 'R_50', 'R_75', 'R_100', '1HZ10V', '1HZ25V', '1HZ50V', '1HZ75V', '1HZ100V'];

export const STRATEGIES: Record<StrategyId, { title: string; tag: string; steps: Step[]; fixedMarket?: string }> = {
  rotator: {
    title: 'GT Sequence Rotator',
    tag: 'OVER SEQUENCE',
    steps: [
      { type: 'DIGITDIFF', barrier: 0, label: 'Differs 0' },
      { type: 'DIGITOVER', barrier: 0, label: 'Over 0' },
      { type: 'DIGITOVER', barrier: 1, label: 'Over 1' },
    ],
  },
  under: {
    title: 'GT Sequence Under',
    tag: 'UNDER SEQUENCE',
    steps: [
      { type: 'DIGITDIFF', barrier: 9, label: 'Differs 9' },
      { type: 'DIGITUNDER', barrier: 9, label: 'Under 9' },
      { type: 'DIGITUNDER', barrier: 8, label: 'Under 8' },
    ],
  },
  // DIGITMATCH pays well but wins about 10% of the time: expect long losing runs.
  match5: {
    title: 'Match 5 · R_25', tag: 'DIGITMATCH', fixedMarket: 'R_25',
    steps: [0, 1, 2].map(() => ({ type: 'DIGITMATCH' as const, barrier: 5, label: 'Match 5' })),
  },
};

export interface CopilotConfig { strategy: StrategyId; stake: number; multiplier: number; takeProfit: number; stopLoss: number; maxRuns: number; realConfirmed: boolean }
export interface CopilotUi { status: Status; message: string; digits: number[]; net: number; runs: number; wins: number; losses: number }

const INITIAL: CopilotUi = { status: 'IDLE', message: 'Ready to scan', digits: [], net: 0, runs: 0, wins: 0, losses: 0 };
const r2 = (n: number) => Number(n.toFixed(2));

interface Session {
  cfg: CopilotConfig; running: boolean; inTrade: boolean; step: number; mkt: number; stake: number;
  mode: 'sequence' | 'recovery'; digits: number[]; net: number; runs: number; wins: number; losses: number;
  gen: number; unTick: (() => void) | null; unContract: (() => void) | null;
}

export function useCopilotEngine(api: DerivApi, onNotify?: (msg: string) => void) {
  const [ui, setUi] = useState<CopilotUi>(INITIAL);
  const S = useRef<Session | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  const push = (status: Status, message: string) => {
    const s = S.current!;
    setUi({ status, message, digits: s.digits, net: r2(s.net), runs: s.runs, wins: s.wins, losses: s.losses });
  };

  const cleanup = (s: Session) => {
    s.gen++;
    s.unTick?.(); s.unTick = null;
    s.unContract?.(); s.unContract = null;
  };

  const stop = useCallback((reason?: string) => {
    const s = S.current;
    if (!s || !s.running) return;
    s.running = false; s.inTrade = false;
    cleanup(s);
    push('STOPPED', reason ?? 'Copilot stopped');
    if (reason) onNotify?.(reason);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onNotify]);

  const fail = (msg: string) => stop(`Error: ${msg}`);

  const watch = async () => {
    const s = S.current!;
    s.unTick?.(); s.unTick = null;
    const gen = ++s.gen;
    try {
      const un = await apiRef.current.subscribe({ ticks: MARKETS[s.mkt], subscribe: 1 }, (m) => onTick(m, gen));
      if (!s.running || gen !== s.gen) un(); else s.unTick = un;
    } catch (e: any) { fail(e?.message ?? 'Could not subscribe to ticks'); }
  };

  const onTick = (m: any, gen: number) => {
    const s = S.current;
    if (!s || !s.running || gen !== s.gen) return;
    if (m.error) return fail(m.error.message);
    if (!m.tick || s.inTrade) return;
    const d = Number(m.tick.quote.toFixed(m.tick.pip_size ?? 2).slice(-1));
    s.digits = [...s.digits, d].slice(-10);
    const sym = MARKETS[s.mkt];

    if (s.mode === 'sequence') {
      const st = STRATEGIES[s.cfg.strategy].steps[s.step];
      return void buy(st.type, st.barrier, `${st.label} · ${sym}`);
    }
    const [a, b] = s.digits.slice(-2);
    if (s.digits.length >= 2 && a % 2 === b % 2) {
      const even = a % 2 === 0;
      return void buy(even ? 'DIGITODD' : 'DIGITEVEN', undefined, `${even ? 'Odd' : 'Even'} recovery · ${sym}`);
    }
    push('SCANNING', `Recovery: waiting for two even or two odd digits · ${sym}`);
  };

  const buy = async (type: string, barrier: number | undefined, label: string) => {
    const s = S.current!;
    s.inTrade = true;
    push('IN TRADE', `${label} · stake ${s.stake.toFixed(2)}`);
    let settled = false;
    try {
      const res = await apiRef.current.send({
        buy: 1,
        price: s.stake,
        parameters: {
          amount: s.stake, basis: 'stake', contract_type: type, currency: apiRef.current.currency,
          duration: 1, duration_unit: 't', symbol: MARKETS[s.mkt],
          ...(barrier !== undefined ? { barrier: String(barrier) } : {}),
        },
      });
      if (res.error) throw new Error(res.error.message);
      const un = await apiRef.current.subscribe(
        { proposal_open_contract: 1, contract_id: res.buy.contract_id, subscribe: 1 },
        (m) => {
          if (m.error) return fail(m.error.message);
          const c = m.proposal_open_contract;
          if (!c?.is_sold || settled) return;
          settled = true;
          s.unContract?.(); s.unContract = null;
          void settle(Number(c.profit));
        },
      );
      if (settled) un(); else s.unContract = un;
    } catch (e: any) { fail(e?.message ?? 'Purchase failed'); }
  };

  const settle = async (profit: number) => {
    const s = S.current!;
    if (!s.running) return;
    s.inTrade = false; s.runs++; s.net += profit;
    let msg: string, rotate = false;
    if (profit > 0) {
      s.wins++; s.stake = s.cfg.stake; s.step = (s.step + 1) % 3;
      s.mode = 'sequence'; s.digits = [];
      if (!STRATEGIES[s.cfg.strategy].fixedMarket) { s.mkt = (s.mkt + 1) % MARKETS.length; rotate = true; }
      msg = `Win +${profit.toFixed(2)} · next ${STRATEGIES[s.cfg.strategy].steps[s.step].label} on ${MARKETS[s.mkt]}`;
    } else if (profit < 0) {
      s.losses++; s.stake = r2(s.stake * s.cfg.multiplier); s.mode = 'recovery'; s.digits = [];
      msg = `Loss ${profit.toFixed(2)} · stake ${s.stake.toFixed(2)} · waiting for two even or two odd digits`;
    } else {
      msg = 'Draw · keeping stake, step and market';
    }
    if (s.net >= s.cfg.takeProfit) return stop(`Take profit reached (+${r2(s.net).toFixed(2)})`);
    if (s.net <= -Math.abs(s.cfg.stopLoss)) return stop(`Stop loss reached (${r2(s.net).toFixed(2)})`);
    if (s.runs >= s.cfg.maxRuns) return stop(`Max runs reached (${s.runs})`);
    push('SCANNING', msg);
    if (rotate) await watch();
  };

  const start = useCallback((cfg: CopilotConfig) => {
    if (S.current?.running) return;
    if (apiRef.current.isReal && !cfg.realConfirmed) { onNotify?.('Confirm real-money trading before starting.'); return; }
    if (![cfg.stake, cfg.multiplier, cfg.takeProfit, cfg.stopLoss, cfg.maxRuns].every((n) => Number.isFinite(n) && n > 0)) {
      onNotify?.('Enter a positive value for every field.');
      return;
    }
    S.current = {
      cfg, running: true, inTrade: false, step: 0, mkt: Math.max(0, MARKETS.indexOf(STRATEGIES[cfg.strategy].fixedMarket ?? MARKETS[0])), stake: cfg.stake, mode: 'sequence', digits: [],
      net: 0, runs: 0, wins: 0, losses: 0, gen: 0, unTick: null, unContract: null,
    };
    push('SCANNING', `Scanning ${MARKETS[S.current!.mkt]}`);
    void watch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onNotify]);

  useEffect(() => () => { if (S.current) { S.current.running = false; cleanup(S.current); } }, []);

  return { ui, start, stop, running: ui.status === 'SCANNING' || ui.status === 'IN TRADE' };
}
