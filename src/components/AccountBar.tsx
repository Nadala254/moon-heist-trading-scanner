import { useDeriv } from '../context/DerivContext';

export default function AccountBar() {
  const { status, error, accounts, active, balance, login, logout, switchAccount } = useDeriv();
  const real = !!active && !active.isDemo;
  const demo = accounts.find((a) => a.isDemo), realAcc = accounts.find((a) => !a.isDemo);
  const pill = (a: typeof demo, label: string, on: boolean, cls: string) => a && (
    <button onClick={() => switchAccount(a.loginid)} aria-pressed={on}
      className={`rounded-md px-3 py-1.5 text-xs font-bold ${on ? cls : 'bg-[#1E293B] text-slate-400'}`}>{label}</button>
  );
  return (
    <header className="sticky top-0 z-40 border-b border-[#1E293B] bg-[#0B101B]">
      {real && <div className="bg-red-600 px-3 py-1 text-center text-xs font-bold text-white">REAL ACCOUNT · trades use real money</div>}
      <div className="mx-auto flex max-w-lg flex-wrap items-center gap-2 px-3 py-2">
        <b className="mr-auto text-base">Moon Heist</b>
        {active ? (
          <>
            {pill(demo, 'DEMO', !real, 'bg-emerald-500 text-emerald-950')}
            {pill(realAcc, 'REAL', real, 'bg-red-600 text-white')}
            <span className="text-xs text-slate-400">{active.loginid} · {balance === null ? '…' : `${balance.toFixed(2)} ${active.currency}`}</span>
            <button onClick={logout} className="text-xs text-slate-400 underline">Log out</button>
          </>
        ) : (
          <button onClick={login} className="rounded-lg bg-cyan-500 px-3 py-1.5 text-sm font-bold text-cyan-950">Log in with Deriv</button>
        )}
      </div>
      <div className="mx-auto max-w-lg px-3 pb-1 text-[11px] text-slate-500">
        {status === 'ready' ? 'Connected' : status === 'connected' ? 'Connected (not authorized)' : 'Connecting…'}
        {error && <span className="ml-2 text-red-400">{error}</span>}
      </div>
    </header>
  );
}
