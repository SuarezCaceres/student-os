import React from 'react';
import { Check, X } from 'lucide-react';
import { useSwipe } from '../../hooks/useSwipe';
import type { ChoreDayItem } from '../../utils/chores';
import { CHORE_CARD_FOREGROUND, CHORE_DONE_COLOR, CHORE_SKIPPED_COLOR, resolveChoreIcon } from '../../utils/choreVisuals';
import { CHORE_ICON_COMPONENTS } from './choreIcons';
import type { ResolveTarget } from './choreListTypes';

export interface ChoreSwipeCardProps {
  /** Quehacer PENDIENTE de hoy. Los resueltos no se pintan aqui: viven en las secciones de debajo (spec 015). */
  item: ChoreDayItem;
  /** Color de fondo de la tarjeta (de la paleta sin verde). */
  color: string;
  /**
   * Pide resolver el quehacer. La tarjeta no guarda nada: lo hace quien la usa y la tarjeta sale de la lista.
   * `source` vale `'gesture'` si vino de deslizar (la lista no mueve el foco) y no se pasa si vino de la casilla o el boton.
   */
  onResolve: (next: ResolveTarget, source?: 'gesture') => void;
}

/**
 * Un quehacer pendiente como tarjeta de color con icono (specs 014 y 015). Se desliza a la derecha para cumplirlo y a la
 * izquierda para marcarlo como no cumplido; al resolverlo sale de la lista (los motivos se eligen en la seccion «No
 * cumplidos», nunca aqui ni en un dialogo).
 *
 * Accesibilidad: el gesto es un atajo. La casilla nativa («Cumplido», con el nombre del quehacer) y el boton «No
 * cumplido» hacen lo mismo con teclado, raton o lector de pantalla. La tarjeta NO es un `label`: el clic que sigue a un
 * arrastre no debe activar la casilla.
 */
export const ChoreSwipeCard: React.FC<ChoreSwipeCardProps> = ({ item, color, onResolve }) => {
  const { chore } = item;
  const swipe = useSwipe({ onSwipe: (direction) => onResolve(direction === 'right' ? 'done' : 'skipped', 'gesture') });
  const Icon = CHORE_ICON_COMPONENTS[resolveChoreIcon(chore)];

  return (
    <li
      className="relative flex flex-col overflow-hidden rounded-[18px]"
      data-testid="chore-card"
      data-chore-id={chore.id}
      data-state="pending"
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
        style={{ backgroundColor: color, color: CHORE_CARD_FOREGROUND, transform: `translateX(${swipe.offset}px)` }}
      >
        <div className="flex items-center gap-3 min-h-[48px]">
          <span aria-hidden="true" className="grid place-items-center w-11 h-11 shrink-0 rounded-full bg-white/20">
            <Icon className="w-6 h-6" strokeWidth={1.75} />
          </span>

          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-medium leading-snug line-clamp-2" title={chore.name}>
              {chore.name}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onResolve('skipped')}
            aria-label={`No cumplido: ${chore.name}`}
            title="No cumplido"
            className="grid place-items-center w-11 h-11 shrink-0 rounded-full bg-white/15 hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>

          {/* Casilla nativa («Cumplido»): invisible y encima del circulo para conservar teclado y lectores de pantalla. */}
          <label className="relative grid place-items-center w-11 h-11 shrink-0 cursor-pointer">
            <input
              type="checkbox"
              className="peer absolute inset-0 w-full h-full m-0 opacity-0 cursor-pointer"
              aria-label={chore.name}
              checked={false}
              onChange={() => onResolve('done')}
            />
            <span
              aria-hidden="true"
              className="grid place-items-center w-8 h-8 rounded-full border-2 border-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white"
            />
          </label>
        </div>
      </div>
    </li>
  );
};
