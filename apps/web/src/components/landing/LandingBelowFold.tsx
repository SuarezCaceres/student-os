import React, { useEffect } from 'react';
import { ModulesSection } from './ModulesSection';
import { ProblemSection } from './ProblemSection';
import { FeatureShowcaseSection } from './FeatureShowcaseSection';
import { AudienceSection } from './AudienceSection';
import { CreatorStorySection } from './CreatorStorySection';

export { LandingFooter } from './LandingFooter';

/** Secciones debajo del Hero. Van con el pie en un archivo aparte que pide `useBelowFold`. */
export const LandingSections: React.FC = () => {
  useScrollToHashOnMount();

  return (
    <>
      {/* 2. Conoce la app: mosaico de módulos con popup de pantallas reales (spec 017) */}
      <ModulesSection />

      {/* 3. «Tu semana hoy»: los pendientes se ordenan al bajar */}
      <ProblemSection />

      {/* 4. Para qué sirve: teléfono fijo que cambia con cada bloque */}
      <FeatureShowcaseSection />

      {/* 5. Para quiénes: perfiles en pestañas */}
      <AudienceSection />

      {/* 6. Por qué existe: la carta del creador */}
      <CreatorStorySection />
    </>
  );
};

/**
 * Si se entra con un ancla (`/#para-quienes`) o se pulsa un enlace de la barra antes de que las secciones estén, el
 * navegador no encuentra a dónde saltar y se queda arriba. Al montarse se salta a mano (spec 022, casos límite).
 */
function useScrollToHashOnMount(): void {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const frame = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, []);
}
