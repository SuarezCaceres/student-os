import React from 'react';
import { LearningCard } from './LearningCard';
import type { CategoryMeta } from './cardCatalog';

interface CategoryCardProps {
  category: CategoryMeta;
  count: number;
  onSelect: () => void;
}

/** Tarjeta de una categoría (Claude, Gemini, Skills…) con su contador de fuentes. */
export const CategoryCard: React.FC<CategoryCardProps> = ({ category, count, onSelect }) => (
  <LearningCard
    title={category.label}
    meta={`${count} fuente${count === 1 ? '' : 's'}`}
    cta="Ver más"
    bg={category.bg}
    ink={category.ink}
    icon={category.icon}
    emoji={category.emoji}
    onClick={onSelect}
  />
);
