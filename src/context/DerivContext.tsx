import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from 'react';
import { DerivError, DerivSocket } from '../services/derivSocket';
import { Account, initAccounts, loadActive, saveActive, clearAccounts, loginUrl } from '../services/oauth';
import type { DerivApi } from '../hooks/useCopilotEngine';

type Status = 'connecting' | 'connected' | 'ready';
interface Ctx {
  status: Status;
  error: string;
  report: string | null;
  accounts: Account[];
  active: Account | null;
  balance: number | null;
  api: DerivApi;
  login: () => void;
  logout: () => void;
  switchAccount: (loginid: string) => void;
  reconnect: () => void;
}
const C = createContext<Ctx | null>(null);
export const useDeriv = () => { const c = useContext(C); if (!c) throw new Error('DerivProvider missing'); return c; };

export function DerivProvider({ children }: { children: ReactNode }) {
  const sock = useRef(new DerivSocket());
  const [accounts, setAccounts] = useState<Account[]>(initAccounts);
  // Safety: default to the Demo account whenever one exists.
  const [activeId, setActiveId] = useState<string | null>(() => {
    const saved = loadActive();
    return saved ?? accounts.find((a) => a.isDemo)?.loginid ?? accounts[0]?.loginid ?? null;
  });
  const [status, setStatus] = useState<Status>('connecting');
  const [error, setError] = useState('');
  const [report, setReport] = useState<string | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [retry, setRetry] = useState(0);
  const active = accounts.find((a) => a.loginid === activeId) ?? null;

  const reconnect = useCallback(() => {
    setReport(null);
    setError('');
    setStatus('connecting');
    setRetry((n) => n + 1);
  }, []);

  useEffect(() => {
    let dead = false, unBal: (() => void) | undefined;
    const s = sock.current;
    s.onClose = () => { if (!dead) { setStatus('connecting'); setTimeout(() => !dead && setRetry((n) => n + 1), 3000); } };
    (async () => {
      try {
        setStatus('connecting'); setBalance(null); setError(''); setReport(null);
        await s.connect();
        if (dead) return;
        setStatus('connected');
        if (!active) return;
        const r = await s.send({ authorize: active.token });
        if (dead) return;
        if (r.error) { setError(`${r.error.message}. Log in again.`); return; }
        setBalance(Number(r.authorize.balance));
        unBal = await s.subscribe({ balance: 1 }, (m) => m.balance && !dead && setBalance(Number(m.balance.balance)));
        if (!dead) setStatus('ready');
      } catch (e: any) {
        if (!dead) {
          setError(e?.message ?? 'Connection failed');
          setReport(e instanceof DerivError ? e.report : String(e));
        }
      }
    })();
    return () => { dead = true; unBal?.(); s.onClose = undefined; s.close(); };
  }, [active?.loginid, retry]);

  const api = useMemo<DerivApi>(() => ({
    currency: active?.currency ?? 'USD',
    loginid: active?.loginid,
    isReal: !!active && !active.isDemo,
    send: (r) => sock.current.send(r),
    subscribe: (r, cb) => sock.current.subscribe(r, cb),
  }), [active?.loginid, active?.currency, active?.isDemo]);

  const value: Ctx = {
    status, error, report, accounts, active, balance, api,
    login: () => { window.location.href = loginUrl(); },
    logout: () => { clearAccounts(); setAccounts([]); setActiveId(null); },
    switchAccount: (id) => { saveActive(id); setActiveId(id); },
    reconnect,
  };
  return <C.Provider value={value}>{children}</C.Provider>;
}
