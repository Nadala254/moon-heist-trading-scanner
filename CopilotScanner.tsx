import { useState } from 'react';
import RealConfirm from './RealConfirm';
import { STRATEGIES, StrategyId, DerivApi, useCopilotEngine } from '../hooks/useCopilotEngine';

interface Props {
  api: DerivApi;           // adapter built from your Deriv WebSocket/OAuth context
  onBack: () => void;      // back to the AI Scanner hub
  onClose: () => void;
}

const PILL: Record<string, string> = {
  IDLE: 'bg-[#1E293B] text-slate-400',
  SCANNING: 'bg-cyan-500/15 text-cyan-400',
  'IN TRADE': 'bg-emerald-500/15 text-emerald-400',
  STOPPED: 'bg-red-500/15 text-red-400',
};

export default function CopilotScanner({ api, onBack, onClose }: Props) {
  const [view, setView] = useState<'select' | 'config'>('select');
  const [strategy, setStrategy] = useState<StrategyId>('rotator');
  const [f, setF] = useState({ stake: '0.5', mult: '2', tp: '5', sl: '10', runs: '50' });
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState(false);
  const { ui, start, stop, running } = useCopilotEngine(api, setNotice);
  const def = STRATEGIES[strategy];

  const toggle = () => {
    if (running) return stop();
    setNotice('');
    if (api.isReal) return setConfirm(true); // Real accounts need explicit confirmation
    launch(false);
  };
  const launch = (realConfirmed: boolean) =>
    start({ strategy, stake: parseFloat(f.stake), multiplier: parseFloat(f.mult), takeProfit: parseFloat(f.tp), stopLoss: parseFloat(f.sl), maxRuns: parseInt(f.runs, 10), realConfirmed });
  const back = () => (view === 'config' ? (running ? null : setView('select')) : onBack());
  const field = (k: keyof typeof f, label: string, step: string) => (
    <label className="block">
      <span className="mb-1 block text-xs text-slate-400">{label}</span>
      <input
        type="number" inputMode="decimal" step={step} min="0" value={f[k]} disabled={running}
        onChange={(e) => setF({ ...f, [k]: e.target.value })}
        className="w-full rounded-lg border border-[#1E293B] bg-[#0B101B] px-3 py-2.5 text-slate-100 outline-none focus:border-cyan-500 disabled:opacity-60"
      />
    </label>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[#1E293B] bg-[#0B101B] p-4 text-slate-100 sm:rounded-2xl">
        <div className="mb-4 flex items-center gap-2">
          <h2 className="flex-1 text-lg font-semibold">Copilot Scanner</h2>
          <button onClick={back} disabled={view === 'config' && running} className="px-2 py-1 text-sm text-slate-400 hover:text-slate-100 disabled:opacity-40">← Back</button>
          <button onClick={onClose} aria-label="Close" className="px-2 text-2xl leading-none text-slate-400 hover:text-slate-100">×</button>
        </div>

        {view === 'select' ? (
          <div className="space-y-3">
            {(Object.keys(STRATEGIES) as StrategyId[]).map((id) => {
              const s = STRATEGIES[id];
              return (
                <button key={id} onClick={() => { setStrategy(id); setView('config'); }}
                  className="block w-full rounded-xl border border-[#1E293B] bg-[#141B29] p-4 text-left hover:border-cyan-500">
                  <div className="flex items-center justify-between">
                    <b className="text-base">{s.title}</b>
                    <span className="rounded-full border border-emerald-500 px-2 py-0.5 text-[11px] font-bold text-emerald-400">{s.tag}</span>
                  </div>
                  <div className="my-3 flex flex-wrap items-center gap-1.5 text-xs">
                    {s.steps.map((st, i) => (
                      <span key={i} className="flex items-center gap-1.5">
                        <span className="rounded-md bg-[#1E293B] px-2 py-1 text-cyan-300">{st.label}</span>
                        <span className="text-slate-500">→</span>
                      </span>
                    ))}
                    <span className="text-slate-400">Repeat</span>
                  </div>
                  <div className="flex justify-between text-xs text-slate-400"><span>↻ Rotate on wins</span><span className="text-cyan-400">Configure session →</span></div>
                </button>
              );
            })}
            <p className="pt-1 text-center text-xs text-slate-500">Set your stake and session limits before starting.</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">{def.title}</h3>
              <button onClick={() => setView('select')} disabled={running} className="text-sm text-cyan-400 disabled:opacity-40">← Change strategy</button>
            </div>

            <div className="rounded-xl border border-[#1E293B] bg-[#141B29] p-3 text-xs leading-relaxed text-slate-300">
              <b className="mb-1 block text-sm text-slate-100">How this strategy trades</b>
              <ul className="list-disc space-y-1 pl-4">
                <li>A win resets the stake, advances the sequence ({def.steps.map((s) => s.label).join(' → ')}) {def.fixedMarket ? `and stays on ${def.fixedMarket}.` : 'and rotates to the next volatility market.'}</li>
                <li>A loss multiplies the stake, then waits for two even or two odd digits and trades the opposite parity.</li>
                <li>Winning a recovery trade resumes the sequence at the next step.</li>
                <li>A draw keeps the stake, step and market.</li>
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {field('stake', 'Base stake (USD)', '0.01')}
              {field('mult', 'Recovery multiplier', '0.1')}
              {field('tp', 'Take profit (USD)', '0.5')}
              {field('sl', 'Stop loss (USD)', '1')}
              {field('runs', 'Max runs', '1')}
            </div>

            <div className="rounded-xl border border-[#1E293B] bg-[#141B29] p-3">
              <div className="flex items-center justify-between">
                <b className="text-xs tracking-wide text-cyan-400">● EXECUTION MONITOR</b>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${PILL[ui.status]}`}>{ui.status}</span>
              </div>
              <div className="my-3 grid grid-cols-10 gap-1">
                {Array.from({ length: 10 }, (_, i) => {
                  const d = ui.digits[i - (10 - ui.digits.length)];
                  const has = d !== undefined;
                  return (
                    <div key={i} className={`grid h-8 place-items-center rounded text-xs font-bold ${!has ? 'bg-[#1E293B]/50' : d % 2 === 0 ? 'bg-cyan-500/20 text-cyan-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                      {has ? d : ''}
                    </div>
                  );
                })}
              </div>
              <div className="text-sm font-medium">{ui.message}</div>
              <div className="text-xs text-slate-400">Volatility indices only</div>
            </div>

            {notice && <div role="alert" className="rounded-lg border border-cyan-500/50 bg-cyan-500/10 px-3 py-2 text-sm text-cyan-200">{notice}</div>}

            <div className="rounded-xl border border-[#1E293B] bg-[#141B29] p-3">
              <div className="text-xs text-slate-400">Net profit</div>
              <div className={`text-3xl font-bold ${ui.net > 0 ? 'text-emerald-400' : ui.net < 0 ? 'text-red-400' : ''}`}>{ui.net.toFixed(2)} USD</div>
              <div className="mt-1 flex gap-4 text-xs text-slate-400">
                <span>TOTAL RUNS: {ui.runs}</span><span>WINS: {ui.wins}</span><span>LOSSES: {ui.losses}</span>
              </div>
            </div>

            <button onClick={toggle}
              className={`w-full rounded-xl px-4 py-3 font-bold ${running ? 'border border-[#1E293B] bg-transparent text-slate-100' : 'bg-emerald-500 text-emerald-950'}`}>
              {running ? 'Stop Copilot' : 'Start Copilot'}
              {!running && <span className="block text-[11px] font-medium opacity-80">Automatic entry / sequence / parity recovery</span>}
            </button>
            <p className="text-center text-xs text-slate-500">Recovery increases exposure and does not guarantee a profit.</p>
          </div>
        )}
      </div>
      {confirm && (
        <RealConfirm
          loginid={api.loginid ?? 'your Real account'}
          summary={[`Strategy: ${def.title}`, `Base stake ${f.stake}, multiplier ${f.mult}`, `Take profit ${f.tp}, stop loss ${f.sl}, max ${f.runs} runs`]}
          onCancel={() => setConfirm(false)}
          onConfirm={() => { setConfirm(false); launch(true); }}
        />
      )}
    </div>
  );
}
