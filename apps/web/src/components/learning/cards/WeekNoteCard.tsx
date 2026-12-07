import React from 'react';
import { LearningCard } from './LearningCard';

interface WeekNoteCardProps {
  week: number;
  /** Texto de la nota de la semana (puede estar vacío). */
  text: string;
  onOpen: () => void;
}

/** Primera tarjeta de la cuadrícula: la nota de la semana, con vista previa de 3 líneas (spec 020). */
export const WeekNoteCard: React.FC<WeekNoteCardProps> = ({ week, text, onOpen }) => {
  const clean = text.trim().replace(/\s+/g, ' ');
  return (
    <LearningCard
      title="Nota de la semana"
      meta={clean || 'Aún no escribes nada. Toca para empezar.'}
      multilineMeta
      cta={clean ? 'Editar' : 'Escribir'}
      bg="var(--surface)"
      ink="var(--ink)"
      icon="memo"
      emoji="📝"
      className="learning-card--note"
      onClick={onOpen}
      srHint={`(semana ${week}, abre el editor)`}
    />
  );
};
