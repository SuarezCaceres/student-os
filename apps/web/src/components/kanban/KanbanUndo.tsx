import React, { useEffect } from 'react';

export const UNDO_MS = 5000;

/** Aviso con «Deshacer» durante 5 s tras pasar una tarea a «Completado» (spec 021, C16). */
export const KanbanUndo: React.FC<{ title: string; onUndo: () => void; onExpire: () => void }> = ({ title, onUndo, onExpire }) => {
  useEffect(() => {
    const timer = window.setTimeout(onExpire, UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [onExpire]);

  return (
    <div className="fixed inset-x-3 bottom-[calc(var(--bottom-bar-h)+8px)] z-40 mx-auto flex max-w-md items-center gap-3 rounded-[16px] border border-[var(--line-strong)] bg-[var(--surface)] py-2 pl-4 pr-2 shadow-lg lg:bottom-6">
      <span className="min-w-0 flex-1 truncate text-[14px] text-[var(--ink)]">«{title}» completada</span>
      <button type="button" onClick={onUndo} className="t-btn t-btn-secondary shrink-0" style={{ minHeight: '44px' }}>
        Deshacer
      </button>
    </div>
  );
};
