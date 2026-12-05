import React, { useId, useState } from 'react';
import { ChevronDown, ChevronRight, Undo2 } from 'lucide-react';
import type { ChoreHardReason } from '../../types';
import { CHORE_HARD_REASON_LABELS, type ChoreDayItem } from '../../utils/chores';
import { resolveChoreIcon } from '../../utils/choreVisuals';
import { CHORE_ICON_COMPONENTS } from './choreIcons';
import type { ChoreResolvedSectionsProps } from './choreListTypes';

const HARD_REASONS = Object.keys(CHORE_HARD_REASON_LABELS) as ChoreHardReason[];

interface RowProps {
  item: ChoreDayItem;
  onUndo: (item: ChoreDayItem) => void;
  /** Solo en «No cumplidos»: pone, cambia o quita el motivo. */
  onReason?: (item: ChoreDayItem, reason: ChoreHardReason | undefined) => void;
}

/** Fila compacta de un quehacer resuelto: icono, nombre y «Deshacer» (y, si no se cumplio, el motivo opcional). */
const ResolvedRow: React.FC<RowProps> = ({ item, onUndo, onReason }) => {
  const { chore, skipReason } = item;
  const reasonLabelId = useId();
  const Icon = CHORE_ICON_COMPONENTS[resolveChoreIcon(chore)];

  return (
    <li
      className="rounded-[12px] border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2"
      data-testid="chore-resolved-row"
      data-chore-id={chore.id}
      data-state={item.state}
    >
      <div className="flex items-center gap-3 min-h-[44px]">
        <span aria-hidden="true" className="grid place-items-center w-8 h-8 shrink-0 rounded-full bg-[var(--surface)] text-[var(--muted)]">
          <Icon className="w-4 h-4" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] text-[var(--ink)] leading-snug line-clamp-2" title={chore.name}>
            {chore.name}
          </p>
          {skipReason && (
            <p className="text-[13px] text-[var(--muted)]" data-testid="chore-skip-reason">
              · {CHORE_HARD_REASON_LABELS[skipReason].toLowerCase()}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => onUndo(item)}
          aria-label={`Deshacer: ${chore.name}`}
          title="Deshacer"
          className="flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] sm:px-3 shrink-0 rounded-full text-[13px] font-medium text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--action)]"
        >
          <Undo2 className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Deshacer</span>
        </button>
      </div>

      {onReason && (
        <div className="pb-1 pt-0.5" data-testid="chore-reasons">
          <p id={reasonLabelId} className="text-[13px] text-[var(--muted)]">
            ¿Quieres contar por qué? Es opcional.
          </p>
          <div role="group" aria-labelledby={reasonLabelId} className="flex flex-wrap gap-2 mt-2">
            {HARD_REASONS.map((reason) => (
              <button
                key={reason}
                type="button"
                aria-pressed={skipReason === reason}
                onClick={() => onReason(item, skipReason === reason ? undefined : reason)}
                className="min-h-[44px] px-4 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--surface-2)] aria-pressed:bg-[var(--action)] aria-pressed:text-[var(--action-ink)] aria-pressed:border-[var(--action)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--action)]"
              >
                {CHORE_HARD_REASON_LABELS[reason]}
              </button>
            ))}
          </div>
        </div>
      )}
    </li>
  );
};

interface SectionProps {
  title: string;
  items: ReadonlyArray<ChoreDayItem>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUndo: (item: ChoreDayItem) => void;
  onReason?: (item: ChoreDayItem, reason: ChoreHardReason | undefined) => void;
  testId: string;
}

/** Una seccion plegable: boton de encabezado con la cantidad y, desplegada, la lista de filas. Sin items no se pinta. */
const ResolvedSection: React.FC<SectionProps> = ({ title, items, open, onOpenChange, onUndo, onReason, testId }) => {
  const panelId = useId();
  if (items.length === 0) return null;
  const Chevron = open ? ChevronDown : ChevronRight;

  return (
    <section data-testid={testId}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onOpenChange(!open)}
        className="flex w-full items-center gap-2 min-h-[44px] px-1 text-left text-[14px] font-medium text-[var(--muted)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--action)] rounded-[8px]"
      >
        <Chevron className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>
          {title} ({items.length})
        </span>
      </button>
      <div id={panelId} hidden={!open}>
        <ul aria-label={title} className="mt-1 grid grid-cols-1 lg:grid-cols-2 gap-2">
          {items.map((item) => (
            <ResolvedRow key={item.chore.id} item={item} onUndo={onUndo} onReason={onReason} />
          ))}
        </ul>
      </div>
    </section>
  );
};

/**
 * Secciones plegables «Cumplidos hoy (N)» y «No cumplidos (N)» debajo de la lista de pendientes (spec 015). Filas sobrias
 * y compactas: lo resuelto no debe llamar mas la atencion que lo pendiente. Los motivos del no cumplido se eligen aqui,
 * dentro de la fila (nunca en un dialogo). «Cumplidos hoy» empieza plegada; «No cumplidos» la controla la vista.
 */
export const ChoreResolvedSections: React.FC<ChoreResolvedSectionsProps> = ({
  done,
  skipped,
  skippedOpen,
  onSkippedOpenChange,
  onUndo,
  onReason,
}) => {
  const [doneOpen, setDoneOpen] = useState(false);
  if (done.length === 0 && skipped.length === 0) return null;

  return (
    <div className="mt-3 flex flex-col gap-1" data-testid="chores-resolved">
      <ResolvedSection title="Cumplidos hoy" items={done} open={doneOpen} onOpenChange={setDoneOpen} onUndo={onUndo} testId="chores-done-section" />
      <ResolvedSection
        title="No cumplidos"
        items={skipped}
        open={skippedOpen}
        onOpenChange={onSkippedOpenChange}
        onUndo={onUndo}
        onReason={onReason}
        testId="chores-skipped-section"
      />
    </div>
  );
};
