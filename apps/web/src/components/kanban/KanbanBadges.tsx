import React from 'react';
import { Briefcase, Dumbbell, Flame, GraduationCap, User } from 'lucide-react';
import type { Category, Priority } from '../../types';

/** Insignia de categoría de una tarea de Kanban. */
export const CategoryBadge: React.FC<{ category: Category }> = ({ category }) => {
  switch (category) {
    case 'universidad':
      return (
        <span className="t-badge t-badge-accent">
          <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Uni</span>
        </span>
      );
    case 'trabajo':
      return (
        <span className="t-badge t-badge-ok">
          <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Trabajo</span>
        </span>
      );
    case 'gym':
      return (
        <span className="t-badge t-badge-gym">
          <Dumbbell className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Gym</span>
        </span>
      );
    case 'personal':
      return (
        <span className="t-badge text-[var(--ink)]">
          <User className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Personal</span>
        </span>
      );
  }
};

/**
 * Insignia de prioridad. «Urgente» se distingue de «Alta» por tres cosas a la vez (spec 016, C3):
 * su palabra, un icono de llama y el relleno sólido en vez del tinte suave.
 */
export const PriorityBadge: React.FC<{ priority: Priority }> = ({ priority }) => {
  switch (priority) {
    case 'urgente':
      return (
        <span className="t-badge t-badge-urgent">
          <Flame className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Urgente</span>
        </span>
      );
    case 'alta':
      return <span className="t-badge t-badge-danger">Alta</span>;
    case 'media':
      return <span className="t-badge t-badge-warn">Media</span>;
    case 'baja':
      return <span className="t-badge">Baja</span>;
  }
};
