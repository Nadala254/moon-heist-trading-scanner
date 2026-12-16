import { useDraggable } from '../hooks/useDraggable';

/** Circular orange-glow "AI" badge. Only the 48px circle takes pointer events. */
export default function AIBadge({ onTap }: { onTap: () => void }) {
  const { pos, dragging, handlers } = useDraggable('aiBadgePos', 48, onTap);
  return (
    <button
      aria-label="Toggle Copilot Scanner"
      {...handlers}
      style={{ left: pos.x, top: pos.y }}
      className={`fixed z-50 h-12 w-12 touch-none select-none rounded-full border border-orange-200/60 text-[17px] font-extrabold text-white
        bg-[radial-gradient(circle_at_50%_35%,#FF9E2C,#FF6A00)] transition-transform
        ${dragging ? 'scale-110 cursor-grabbing shadow-[0_0_26px_10px_rgba(255,158,44,0.55)]' : 'cursor-grab shadow-[0_0_18px_6px_rgba(255,106,0,0.45)] hover:scale-105 active:scale-95'}`}
    >
      AI
    </button>
  );
}
