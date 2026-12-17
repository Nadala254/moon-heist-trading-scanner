import { useState } from 'react';
import AccountBar from './components/AccountBar';
import AIBadge from './components/AIBadge';
import TickPanel from './components/TickPanel';
import CopilotScanner from './components/CopilotScanner';
import { useDeriv } from './context/DerivContext';
import { DerivError } from './services/derivSocket';

export default function App() {
  const { status, active, api, login } = useDeriv();
  const [open, setOpen] = useState(false);
  const [diagReport, setDiagReport] = useState<string | null>(null);
  const ready = status === 'ready' && !!active;

  const handleOpenScanner = () => {
    try {
      setDiagReport(null);
      setOpen(true);
    } catch (e) {
      setDiagReport(e instanceof DerivError ? e.report : String(e));
    }
  };

  return (
    <div className="min-h-screen bg-[#0B101B] text-slate-100">
      <AccountBar />
      <main className="mx-auto max-w-lg space-y-4 p-4">
        <TickPanel />
        <section className="rounded-xl border border-[#1E293B] bg-[#141B29] p-4">
          <div className="text-xs text-slate-400">1 FREE BOTS · OPEN ACCESS</div>
          <h2 className="mt-1 text-xl font-bold">Moon Heist</h2>
          <p className="mb-3 text-sm text-slate-400">Digit sequences with parity recovery. Start on a Demo account.</p>
          <button onClick={handleOpenScanner} className="w-full rounded-lg bg-cyan-500 py-3 font-bold text-cyan-950">
            Open Copilot Scanner
          </button>
        </section>

        {diagReport && (
          <section className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-rose-300">
                Connection Diagnostic Report
              </span>
              <button
                onClick={() => setDiagReport(null)}
                className="rounded bg-rose-500/20 px-2.5 py-1 text-xs font-medium text-rose-200"
              >
                Retry
              </button>
            </div>
            <pre style={{ whiteSpace: 'pre-wrap', fontSize: '12px' }} className="text-rose-100">
              {diagReport}
            </pre>
          </section>
        )}

        <p className="text-center text-xs text-slate-500">Trading carries risk. Recovery does not guarantee a profit.</p>
      </main>
      <AIBadge onTap={() => setOpen((o) => !o)} />
      {open && ready && (
        <CopilotScanner key={active!.loginid} api={api} onBack={() => setOpen(false)} onClose={() => setOpen(false)} />
      )}
      {open && !ready && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-sm rounded-2xl border border-[#1E293B] bg-[#0B101B] p-5 text-center" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-semibold">{active ? 'Connecting to your account…' : 'Log in to use Copilot'}</h3>
            {!active && <button onClick={login} className="mt-4 w-full rounded-lg bg-cyan-500 py-3 font-bold text-cyan-950">Log in with Deriv</button>}
          </div>
        </div>
      )}
    </div>
  );
}
