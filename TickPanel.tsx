import { useEffect, useState } from 'react';
import { useDeriv } from '../context/DerivContext';
import { TICK_SYMBOL } from '../config';

export default function TickPanel() {
  const { api, status } = useDeriv();
  const [price, setPrice] = useState<string>('—');
  const [digits, setDigits] = useState<number[]>([]);
  useEffect(() => {
    if (status === 'connecting') return;
    let dead = false, un: (() => void) | undefined;
    api.subscribe({ ticks: TICK_SYMBOL }, (m) => {
      if (!m.tick || dead) return;
      const s = Number(m.tick.quote).toFixed(m.tick.pip_size ?? 2);
      setPrice(s); setDigits((d) => [...d, Number(s.slice(-1))].slice(-20));
    }).then((u) => (dead ? u() : (un = u))).catch(() => {});
    return () => { dead = true; un?.(); };
  }, [api, status]);
  return (
    <section className="rounded-xl border border-[#1E293B] bg-[#141B29] p-4">
      <div className="text-xs text-slate-400">Live ticks · {TICK_SYMBOL}</div>
      <div className="text-3xl font-bold">{price}</div>
      <div className="mt-2 flex flex-wrap gap-1">
        {digits.map((d, i) => (
          <span key={i} className={`rounded px-1.5 py-0.5 text-xs font-bold ${d % 2 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-cyan-500/20 text-cyan-300'}`}>{d}</span>
        ))}
      </div>
    </section>
  );
}
