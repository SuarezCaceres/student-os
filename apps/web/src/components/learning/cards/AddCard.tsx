import React from 'react';
import { Plus } from 'lucide-react';
import './learningCards.css';

interface AddCardProps {
  onClick: () => void;
}

/** Tarjeta «+» al final de la cuadrícula: abre el formulario para agregar otra fuente (spec 019). */
export const AddCard: React.FC<AddCardProps> = ({ onClick }) => (
  <button type="button" onClick={onClick} className="learning-add-card" aria-label="Agregar fuente">
    <span className="flex flex-col items-center gap-1.5">
      <Plus className="w-8 h-8" aria-hidden="true" />
      <span className="text-xs font-semibold uppercase tracking-wide">Agregar</span>
    </span>
  </button>
);
