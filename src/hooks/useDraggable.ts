import { PointerEvent, useCallback, useEffect, useRef, useState } from 'react';

const TAP = 6; // px: movement below this is a tap, above it is a drag

export function useDraggable(key: string, size: number, onTap: () => void, margin = 12) {
  const clampP = useCallback((p: { x: number; y: number }) => ({
    x: Math.min(Math.max(margin, p.x), window.innerWidth - size - margin),
    y: Math.min(Math.max(margin, p.y), window.innerHeight - size - margin),
  }), [size, margin]);

  const [pos, setPos] = useState(() => {
    try {
      const s = JSON.parse(localStorage.getItem(key) || 'null');
      if (s && Number.isFinite(s.x) && Number.isFinite(s.y)) return clampP(s);
    } catch { /* ignore */ }
    return clampP({ x: window.innerWidth - size - 16, y: 72 }); // upper-right default
  });
  const [dragging, setDragging] = useState(false);
  const d = useRef<{ sx: number; sy: number; ox: number; oy: number; moved: number } | null>(null);
  const save = (p: { x: number; y: number }) => { try { localStorage.setItem(key, JSON.stringify(p)); } catch { /* ignore */ } };

  useEffect(() => {
    const r = () => setPos((p) => clampP(p));
    window.addEventListener('resize', r);
    return () => window.removeEventListener('resize', r);
  }, [clampP]);

  const end = (e: PointerEvent, cancel: boolean) => {
    const s = d.current; if (!s) return;
    d.current = null; setDragging(false);
    if (s.moved < TAP) { setPos({ x: s.ox, y: s.oy }); if (!cancel) onTap(); return; }
    const p = clampP({ x: s.ox + e.clientX - s.sx, y: s.oy + e.clientY - s.sy });
    setPos(p); save(p);
  };

  const handlers = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      d.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y, moved: 0 };
      setDragging(true);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const s = d.current; if (!s) return;
      const dx = e.clientX - s.sx, dy = e.clientY - s.sy;
      s.moved = Math.max(s.moved, Math.hypot(dx, dy));
      setPos(clampP({ x: s.ox + dx, y: s.oy + dy })); // offset-based: no jump on grab
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => end(e, false),
    onPointerCancel: (e: PointerEvent<HTMLElement>) => end(e, true),
    onClick: (e: React.MouseEvent) => { if (e.detail === 0) onTap(); }, // keyboard Enter/Space
  };
  return { pos, dragging, handlers };
}
