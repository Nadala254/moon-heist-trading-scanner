interface Props { loginid: string; summary: string[]; onConfirm: () => void; onCancel: () => void }

/** Explicit confirmation before a session may place orders on a Real account. */
export default function RealConfirm({ loginid, summary, onConfirm, onCancel }: Props) {
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/80 p-4" onClick={(e) => e.stopPropagation()}>
      <div role="alertdialog" aria-modal="true" className="w-full max-w-sm rounded-2xl border border-red-500 bg-[#141B29] p-5 text-slate-100">
        <h3 className="text-lg font-bold text-red-400">Trade with real money?</h3>
        <p className="mt-2 text-sm text-slate-300">Copilot will place orders automatically on <b>{loginid}</b> (Real). Losses are real, and recovery stakes grow after each loss.</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-300">{summary.map((s) => <li key={s}>{s}</li>)}</ul>
        <div className="mt-5 flex gap-3">
          <button onClick={onCancel} className="flex-1 rounded-lg border border-[#1E293B] py-2.5 font-semibold">Cancel</button>
          <button onClick={onConfirm} className="flex-1 rounded-lg bg-red-600 py-2.5 font-bold text-white">Start on Real</button>
        </div>
      </div>
    </div>
  );
}
