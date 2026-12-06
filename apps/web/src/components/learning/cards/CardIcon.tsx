import React, { useState } from 'react';
import { iconSrc } from './cardCatalog';

interface CardIconProps {
  /** Nombre del archivo en `public/learning/` (sin extensión). */
  icon: string;
  /** Respaldo si la imagen no carga. */
  emoji: string;
}

/** Icono 3D decorativo de una tarjeta; el nombre accesible lo da el título de la tarjeta. */
export const CardIcon: React.FC<CardIconProps> = ({ icon, emoji }) => {
  const [failed, setFailed] = useState(false);

  return (
    <span className="learning-card__icon" aria-hidden="true">
      {failed ? (
        emoji
      ) : (
        <img
          src={iconSrc(icon)}
          alt=""
          width={256}
          height={256}
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
};
