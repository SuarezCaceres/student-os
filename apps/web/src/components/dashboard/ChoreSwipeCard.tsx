import React, { useId } from 'react';
import { Check, Undo2, X } from 'lucide-react';
import { useSwipe } from '../../hooks/useSwipe';
import type { ChoreHardReason } from '../../types';
import { CHORE_HARD_REASON_LABELS, nextStateAfterSwipe, type ChoreDayItem, type ChoreItemState } from '../../utils/chores';
import { CHORE_CARD_FOREGROUND, CHORE_DONE_COLOR, CHORE_SKIPPED_COLOR, resolveChoreIcon } from '../../utils/choreVisuals';
import { CHORE_ICON_COMPONENTS } from './choreIcons';

export interface ChoreSwipeCardProps {
  item: ChoreDayItem;
  /** Color de fondo mientras esta pendiente (de la paleta sin verde). */
  color: string;
  /** Pide pasar a otro estado. La tarjeta no guarda nada: lo hace quien la usa. */
  onChange: (next: ChoreItemState) => void;
  /** Pone, cambia o quita (`undefined`) el motivo de un no cumplido. */
  onReason: (reason: ChoreHardReason | undefined) => void;
}

const HARD_REASONS = Object.keys(CHORE_HARD_REASON_LABELS) as ChoreHardReason[];

const STATUS_LABEL: Record<ChoreItemState, string | null> = { pending: null, done: 'Cumplido', skipped: 'No cumplido' };

/**
 * Un quehacer de hoy como tarjeta de color con icono (spec 014). Se desliza a la derecha para cumplirlo y a la izquierda
 * para marcarlo como no cumplido; al marcarlo, las opciones de motivo salen EN la propia tarjeta (nunca un dialogo).
 *
 * Accesibilidad: el gesto es un atajo. La casilla nativa («Cumplido», con el nombre del quehacer) y los botones
 * «No cumplido» y «Deshacer» hacen lo mismo con teclado, raton o lector de pantalla. La tarjeta NO es un `label`: el clic
 * que sigue a un arrastre no debe activar la casilla.
 */
export const ChoreSwipeCard: React.FC<ChoreSwipeCardProps> = ({ item, color, onChange, onReason }) => {
  const { chore, state, skipReason } = item;
  const reasonLabelId = useId();
  const swipe = useSwipe({ onSwipe: (direction) => onChange(nextStateAfterSwipe(state, direction)) });
  const Icon = CHORE_ICON_COMPONENTS[resolveChoreIcon(chore)];
  const background = state === 'done' ? CHORE_DONE_COLOR : state === 'skipped' ? CHORE_SKIPPED_COLOR : color;
  const status = STATUS_LABEL[state];

  return (
    <li
      className="relative flex flex-col overflow-hidden rounded-[18px]"
      data-testid="chore-card"
      data-chore-id={chore.id}
      data-state={state}
      data-armed={swipe.progress >= 1 ? 'true' : 'false'}
    >
      {/* Lo que asoma detras al arrastrar: verde a la izquierda (cumplir) y gris a la derecha (no cumplir). */}
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-between px-5 text-white text-[13px] font-medium"
        style={{ background: `linear-gradient(to right, ${CHORE_DONE_COLOR} 50%, ${CHORE_SKIPPED_COLOR} 50%)` }}
      >
        <span className="flex items-center gap-2">
          <Check className="w-5 h-5" /> Cumplido
        </span>
        <span className="flex items-center gap-2">
          No cumplido <X className="w-5 h-5" />
        </span>
      </div>

      <div
        {...swipe.handlers}
        data-testid="chore-card-surface"
        data-dragging={swipe.dragging ? 'true' : 'false'}
        className="chore-swipe relative flex-1 touch-pan-y select-none cursor-grab active:cursor-grabbing px-3.5 py-3"
        style={{ backgroundColor: background, color: CHORE_CARD_FOREGROUND, transform: `translateX(${swipe.offset}px)` }}
      >
        <div className="flex items-center gap-3 min-h-[48px]">
          <span aria-hidden="true" className="grid place-items-center w-11 h-11 shrink-0 rounded-full bg-white/20">
            <Icon className="w-6 h-6" strokeWidth={1.75} />
          </span>

          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-medium leading-snug line-clamp-2" title={chore.name}>
              {chore.name}
            </p>
            {status && (
              <p className="text-[13px] opacity-90 flex items-center gap-1" data-testid="chore-status">
                {state === 'done' && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                {status}
                {state === 'skipped' && skipReason && <span> · {CHORE_HARD_REASON_LABELS[skipReason].toLowerCase()}</span>}
              </p>
            )}
          </div>

          {state === 'pending' ? (
            <button
              type="button"
              onClick={() => onChange('skipped')}
              aria-label={`No cumplido: ${chore.name}`}
              title="No cumplido"
              className="grid place-items-center w-11 h-11 shrink-0 rounded-full bg-white/15 hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onChange('pending')}
              aria-label={`Deshacer: ${chore.name}`}
              title="Deshacer"
              className="flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] sm:px-3 shrink-0 rounded-full bg-white/15 hover:bg-white/25 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Undo2 className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Deshacer</span>
            </button>
          )}

          {/* Casilla nativa («Cumplido»): invisible y encima del circulo para conservar teclado y lectores de pantalla. */}
          <label className="relative grid place-items-center w-11 h-11 shrink-0 cursor-pointer">
            <input
              type="checkbox"
              className="peer absolute inset-0 w-full h-full m-0 opacity-0 cursor-pointer"
              aria-label={chore.name}
              checked={state === 'done'}
              onChange={(event) => onChange(event.target.checked ? 'done' : 'pending')}
            />
            <span
              aria-hidden="true"
              className="grid place-items-center w-8 h-8 rounded-full border-2 border-white peer-checked:bg-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white"
              style={{ color: CHORE_DONE_COLOR }}
            >
              {state === 'done' && <Check className="w-5 h-5" strokeWidth={3} />}
            </span>
          </label>
        </div>

        {state === 'skipped' && (
          <div className="mt-2.5 pt-2.5 border-t border-white/25" data-testid="chore-reasons">
            <p id={reasonLabelId} className="text-[13px] opacity-90">
              ¿Quieres contar por qué? Es opcional.
            </p>
            <div role="group" aria-labelledby={reasonLabelId} className="flex flex-wrap gap-2 mt-2">
              {HARD_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  aria-pressed={skipReason === reason}
                  onClick={() => onReason(skipReason === reason ? undefined : reason)}
                  className="min-h-[44px] px-4 rounded-full border border-white/50 bg-white/10 text-[13px] font-medium hover:bg-white/20 aria-pressed:bg-white aria-pressed:text-stone-900 aria-pressed:border-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {CHORE_HARD_REASON_LABELS[reason]}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </li>
  );
};
