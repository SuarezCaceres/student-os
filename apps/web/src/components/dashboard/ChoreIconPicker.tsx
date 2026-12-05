import React, { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Chore, ChoreIcon } from '../../types';
import { autoChoreIcon, CHORE_ICON_KEYS, CHORE_ICON_LABELS, resolveChoreIcon } from '../../utils/choreVisuals';
import { CHORE_ICON_COMPONENTS } from './choreIcons';

export interface ChoreIconPickerProps {
  chore: Pick<Chore, 'name' | 'icon'>;
  /** Elige un icono; `null` vuelve al automatico segun el nombre. */
  onChange: (icon: ChoreIcon | null) => void;
}

/**
 * Icono de un quehacer en el editor (spec 014): un boton con el icono actual que despliega las doce opciones y
 * «Automático». Cada opcion es un boton con `aria-pressed` y nombre accesible, usable con teclado.
 */
export const ChoreIconPicker: React.FC<ChoreIconPickerProps> = ({ chore, onChange }) => {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const current = resolveChoreIcon(chore);
  const CurrentIcon = CHORE_ICON_COMPONENTS[current];
  const AutoIcon = CHORE_ICON_COMPONENTS[autoChoreIcon(chore.name)];

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Icono de ${chore.name}: ${CHORE_ICON_LABELS[current]}${chore.icon ? '' : ' (automático)'}`}
        onClick={() => setOpen((value) => !value)}
        className="t-btn t-btn-secondary shrink-0 gap-1 px-2.5 min-h-[44px]"
      >
        <CurrentIcon className="w-5 h-5" aria-hidden="true" />
        <ChevronDown className={`w-3.5 h-3.5 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div
          id={panelId}
          role="group"
          aria-label={`Elegir icono de ${chore.name}`}
          className="flex flex-wrap gap-1.5 mt-2 p-2 rounded-[12px] bg-[var(--surface-2)]"
        >
          <button
            type="button"
            aria-pressed={!chore.icon}
            onClick={() => onChange(null)}
            className={`t-btn min-h-[44px] gap-1.5 px-3 text-[13px] ${!chore.icon ? 't-btn-primary' : 't-btn-secondary'}`}
          >
            <AutoIcon className="w-4 h-4" aria-hidden="true" />
            <span>Automático</span>
          </button>
          {CHORE_ICON_KEYS.map((key) => {
            const Icon = CHORE_ICON_COMPONENTS[key];
            return (
              <button
                key={key}
                type="button"
                aria-pressed={chore.icon === key}
                aria-label={CHORE_ICON_LABELS[key]}
                title={CHORE_ICON_LABELS[key]}
                onClick={() => onChange(key)}
                className={`t-btn min-h-[44px] min-w-[44px] px-0 ${chore.icon === key ? 't-btn-primary' : 't-btn-secondary'}`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
