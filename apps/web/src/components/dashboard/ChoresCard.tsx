import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { CloudRain, History, Plus, SlidersHorizontal, Undo2 } from 'lucide-react';
import type { UseChoresResult } from '../../hooks/useChores';
import type { ChoreDayItem } from '../../utils/chores';
import { choreColorAt } from '../../utils/choreVisuals';
import { ChoreResolvedSections } from './ChoreResolvedSections';
import { ChoreSwipeList } from './ChoreSwipeList';
import type { ResolveTarget } from './choreListTypes';
import { ChoresOffline, ChoresSkeleton } from './ChoresCardStates';
import { ChoresChart } from './ChoresChart';
import { ChoresEditor } from './ChoresEditor';
import { ChoresHardPanel } from './ChoresHardPanel';
import { ChoresHistory } from './ChoresHistory';

export interface ChoresCardProps {
  /** Estado y acciones de los quehaceres (`useChores`), que `App` pasa a la pestaña «Quehaceres». */
  chores: UseChoresResult;
}

/** Tiempo de espera de la primera sincronización antes de dejar de mostrar el esqueleto. */
const SYNC_WAIT_MS = 8_000;

/**
 * Contenido de la pestaña «Quehaceres» (spec 015), de arriba abajo: encabezado, gráfica «Tu semana» (siempre visible),
 * mensaje y barra de meta, «Hoy no puedo», pendientes y secciones de resueltos. Todo se deriva de `summary`: aquí no hay
 * lógica de metas ni de estados, solo presentación y el anuncio `aria-live` de cada cambio.
 */
export const ChoresCard: React.FC<ChoresCardProps> = ({ chores }) => {
  const { ready, summary, stats, history, today } = chores;
  const baseId = useId();
  const listId = `${baseId}-list`;
  const headingId = `${baseId}-pending`;
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  // «No cumplidos» se abre sola al marcar uno (para poder elegir el motivo) y se puede volver a plegar.
  const [skippedOpen, setSkippedOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [waitedTooLong, setWaitedTooLong] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  // Id del quehacer que se acaba de deshacer con el foco dentro de su fila: esa fila desaparece, así que el foco pasa a su casilla.
  const focusAfterUndo = useRef<string | null>(null);
  // Estable: ModalShell reengancha su efecto (y roba el foco) si `onClose` cambia en cada render.
  const closeEditor = useCallback(() => setIsEditorOpen(false), []);

  // Sin red o con la API caída `ready` puede tardar indefinidamente: tras un tiempo se explica en vez de seguir cargando.
  // No se siembra nada en local (se pisaría lo que la cuenta ya tenga en otro dispositivo).
  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => setWaitedTooLong(true), SYNC_WAIT_MS);
    return () => clearTimeout(timer);
  }, [ready]);

  // Al deshacer, la fila resuelta se desmonta y el foco caería en `body`: se lleva a la casilla del quehacer que reaparece.
  useEffect(() => {
    const id = focusAfterUndo.current;
    if (!id) return;
    const target = Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[data-testid="chore-card"]') ?? []).find((el) => el.dataset.choreId === id);
    const input = target?.querySelector<HTMLInputElement>('input[type="checkbox"]');
    if (input) {
      input.focus();
      focusAfterUndo.current = null;
    }
  }, [summary.items]);

  if (!ready) return waitedTooLong ? <ChoresOffline /> : <ChoresSkeleton />;

  const { applicableCount, completedCount, pendingCount, hard, goal, status } = summary;
  const total = Math.max(applicableCount, completedCount);
  const showBar = !hard && applicableCount > 0;
  // Con todos los niveles alcanzados (`goal` nulo) la barra queda llena; nunca se divide entre cero.
  const percent = goal === null ? 100 : Math.min(100, Math.round((completedCount / Math.max(1, goal)) * 100));
  const reached = status === 'level' || status === 'all-done';

  const pending = summary.items.filter((item) => item.state === 'pending');
  const done = summary.items.filter((item) => item.state === 'done');
  const skipped = summary.items.filter((item) => item.state === 'skipped');
  // El color sale de la posición en la lista COMPLETA, no en la de hoy: no cambia de un día a otro.
  const position = new Map(chores.chores.map((chore, index) => [chore.id, index]));
  const colorOf = (choreId: string) => choreColorAt(position.get(choreId) ?? 0);

  const resolve = (item: ChoreDayItem, next: ResolveTarget) => {
    const { id, name } = item.chore;
    if (next === 'done') {
      chores.setDone(id, true);
    } else {
      chores.setSkipped(id, true);
      setSkippedOpen(true);
    }
    setAnnouncement(`${name}: pasó a ${next === 'done' ? 'Cumplidos hoy' : 'No cumplidos'}`);
  };

  const undo = (item: ChoreDayItem) => {
    const { id, name } = item.chore;
    if (rootRef.current?.contains(document.activeElement)) focusAfterUndo.current = id;
    if (item.state === 'done') chores.setDone(id, false);
    else chores.setSkipped(id, false);
    setAnnouncement(`${name}: de nuevo pendiente`);
  };

  return (
    <div ref={rootRef} className="t-card flex flex-col p-6" data-testid="chores-card">
      <div className="flex items-start justify-between gap-2 pb-3.5 border-b border-[var(--line)]">
        <div className="min-w-0">
          <h3 className="text-base font-medium text-[var(--ink)]">Quehaceres</h3>
          <p className="text-[13px] text-[var(--muted)] mt-0.5">{summary.dayOfWeek} · reinicio diario</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsEditorOpen(true)}
            aria-label="Editar quehaceres y metas"
            className="t-btn t-btn-ghost px-2.5 text-[13px]"
            title="Editar quehaceres y metas"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Editar</span>
          </button>
          <span
            className={`t-badge t-num ${reached ? 't-badge-ok' : 't-badge-accent'}`}
            role="img"
            aria-label={`${completedCount} de ${total} quehaceres completados`}
          >
            {completedCount}/{total}
          </span>
        </div>
      </div>

      <div className="pt-4 pb-4 border-b border-[var(--line)]">
        <ChoresChart stats={stats} />
      </div>

      <p
        aria-live="polite"
        className={`text-[15px] font-medium mt-3.5 ${reached ? 'text-[var(--ok)]' : 'text-[var(--ink)]'}`}
        data-testid="chores-message"
      >
        {summary.message}
      </p>

      {showBar && (
        <div
          role="progressbar"
          aria-label="Progreso hacia la meta de hoy"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="w-full h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden mt-2.5"
        >
          <div
            className="h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${percent}%`, backgroundColor: percent >= 100 ? 'var(--ok)' : 'var(--action)' }}
          />
        </div>
      )}

      {hard && <ChoresHardPanel reason={summary.reason} onReason={chores.markHardDay} />}

      {applicableCount === 0 ? (
        !hard && (
          <div className="mt-4 flex flex-col items-start gap-3" data-testid="chores-empty">
            <button type="button" onClick={() => setIsEditorOpen(true)} className="t-btn t-btn-secondary px-3.5 text-[13px]">
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Añadir un quehacer</span>
            </button>
          </div>
        )
      ) : (
        <>
          <h4 id={headingId} tabIndex={-1} className="mt-5 text-[15px] font-medium text-[var(--ink)] outline-none">
            Pendientes
          </h4>
          {/* Siempre montada: sin pendientes no pinta nada, pero su efecto es el que lleva el foco al encabezado. */}
          <ChoreSwipeList items={pending} colorOf={colorOf} listId={listId} headingId={headingId} onResolve={resolve} />
          {pendingCount === 0 && (
            <p className="mt-2 text-[14px] text-[var(--muted)]" data-testid="chores-nothing-pending">
              No te queda nada pendiente hoy.
            </p>
          )}
          <ChoreResolvedSections
            done={done}
            skipped={skipped}
            skippedOpen={skippedOpen}
            onSkippedOpenChange={setSkippedOpen}
            onUndo={undo}
            onReason={(item, reason) => chores.setSkipReason(item.chore.id, reason)}
          />
        </>
      )}

      <div aria-live="polite" className="sr-only" data-testid="chores-announcement">
        {announcement}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {hard ? (
          <button type="button" onClick={chores.undoHardDay} className="t-btn t-btn-secondary px-3.5 text-[13px]">
            <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Deshacer</span>
          </button>
        ) : (
          <button type="button" onClick={() => chores.markHardDay()} className="t-btn t-btn-secondary px-3.5 text-[13px]">
            <CloudRain className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hoy no puedo</span>
          </button>
        )}
        <button
          type="button"
          aria-expanded={isHistoryOpen}
          aria-controls={`${baseId}-history`}
          onClick={() => setIsHistoryOpen((open) => !open)}
          className="t-btn t-btn-ghost px-3 text-[13px] ml-auto"
        >
          <History className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isHistoryOpen ? 'Ocultar historial' : 'Ver historial'}</span>
        </button>
      </div>

      {isHistoryOpen && (
        <div id={`${baseId}-history`} className="mt-4 pt-4 border-t border-[var(--line)]">
          <ChoresHistory history={history} today={today} />
        </div>
      )}

      <ChoresEditor isOpen={isEditorOpen} onClose={closeEditor} chores={chores} />
    </div>
  );
};
