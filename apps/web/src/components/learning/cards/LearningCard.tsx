import React, { createElement } from 'react';
import { ArrowRight } from 'lucide-react';
import { CardIcon } from './CardIcon';
import { useTiltOnHover } from './useTiltOnHover';
import './learningCards.css';

interface LearningCardProps {
  title: string;
  /** Línea pequeña bajo el título (contador, tipo de fuente…). */
  meta?: string;
  /** Texto de abajo a la izquierda («Ver más», «Abrir»). Sin él no se pinta. */
  cta?: string;
  bg: string;
  ink: string;
  icon: string;
  emoji: string;
  /** Con `href` la tarjeta es un enlace; con `onClick`, un botón; sin ninguno, un bloque. */
  href?: string;
  onClick?: () => void;
  /** Texto solo para lectores de pantalla (p. ej. «se abre en nueva pestaña»). */
  srHint?: string;
  /** `meta` en hasta 3 líneas (vista previa de una nota) en vez de una sola. */
  multilineMeta?: boolean;
  /** Clase extra de la tarjeta (p. ej. `learning-card--note`). */
  className?: string;
}

/** Cara de una tarjeta de Aprendizaje: título, texto inferior e icono 3D con efecto «agarrar». */
export const LearningCard: React.FC<LearningCardProps> = ({
  title,
  meta,
  cta,
  bg,
  ink,
  icon,
  emoji,
  href,
  onClick,
  srHint,
  multilineMeta,
  className,
}) => {
  const { ref, ...tilt } = useTiltOnHover<HTMLElement>();

  const tag = href ? 'a' : onClick ? 'button' : 'div';
  const linkProps = href ? { href, target: '_blank', rel: 'noopener noreferrer' } : {};
  const buttonProps = tag === 'button' ? { type: 'button' } : {};

  return createElement(
    tag,
    {
      ref,
      className: className ? `learning-card ${className}` : 'learning-card',
      style: { '--card-bg': bg, '--card-ink': ink } as React.CSSProperties,
      onClick,
      ...linkProps,
      ...buttonProps,
      ...tilt,
    },
    <CardIcon icon={icon} emoji={emoji} />,
    <span className="learning-card__title" title={title}>
      {title}
    </span>,
    meta ? (
      <span className={`learning-card__meta block${multilineMeta ? ' learning-card__meta--lines' : ''}`}>{meta}</span>
    ) : null,
    cta ? (
      <span className="learning-card__cta">
        {cta}
        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
      </span>
    ) : null,
    srHint ? <span className="sr-only">{srHint}</span> : null
  );
};
