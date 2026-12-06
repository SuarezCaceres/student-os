import React from 'react';
import { Trash2 } from 'lucide-react';
import type { LearningResource } from '../../../types';
import { LearningCard } from './LearningCard';
import { categoryOf, normalizeUrl, typeOfResource } from './cardCatalog';

interface SourceCardProps {
  resource: LearningResource;
  onDelete: (id: string) => void;
}

/**
 * Tarjeta de una fuente guardada. Hereda el color de su categoría y el icono de su tipo.
 * El botón de eliminar es hermano de la tarjeta (no va dentro del enlace): HTML válido y
 * el clic no abre el enlace.
 */
export const SourceCard: React.FC<SourceCardProps> = ({ resource, onDelete }) => {
  const category = categoryOf(resource.category);
  const type = typeOfResource(resource);
  const href = normalizeUrl(resource.url);
  const meta = resource.notes ? `${type.label} · ${resource.notes}` : type.label;

  return (
    <div className="relative">
      <LearningCard
        title={resource.title}
        meta={meta}
        cta={href ? 'Abrir' : undefined}
        bg={category.bg}
        ink={category.ink}
        icon={type.icon}
        emoji={type.emoji}
        href={href ?? undefined}
        srHint={href ? '(se abre en una pestaña nueva)' : undefined}
      />
      <button
        type="button"
        onClick={() => onDelete(resource.id)}
        className="absolute top-2 right-2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/35 text-white/80 transition-colors hover:bg-black/60 hover:text-white focus-visible:outline-2 focus-visible:outline-[var(--action)] cursor-pointer"
        aria-label={`Eliminar fuente ${resource.title}`}
        title="Eliminar fuente"
      >
        <Trash2 className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
};
