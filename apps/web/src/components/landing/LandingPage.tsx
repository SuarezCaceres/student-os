import React, { useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { LandingNavbar } from './LandingNavbar';
import { HeroSection } from './HeroSection';
import { ModulesSection } from './ModulesSection';
import { ProblemSection } from './ProblemSection';
import { FeatureShowcaseSection } from './FeatureShowcaseSection';
import { AudienceSection } from './AudienceSection';
import { CreatorStorySection } from './CreatorStorySection';
import { LandingFooter } from './LandingFooter';
import { useLandingTheme } from './landingTheme';
import { AuthModal } from '../auth/AuthModal';
import { CalendarLinkNotice } from '../auth/CalendarLinkNotice';

/**
 * Landing publica: es lo unico que se ve sin sesion. El unico acceso es «Continuar con Google» (spec 009): no hay registro
 * con correo, ni demo, ni modo sin cuenta. Al volver de Google con la sesion iniciada, `App.tsx` entra a la app solo.
 * Tiene paleta propia, siempre oscura (spec 022): `useLandingTheme` la activa en <html> solo mientras se ve.
 */
export const LandingPage: React.FC = () => {
  useLandingTheme();
  useScrollToHashOnMount();
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const openAuth = () => setIsAuthOpen(true);

  return (
    <MotionConfig reducedMotion="user">
      <div className="landing-font min-h-screen overflow-x-clip bg-[var(--bg)] text-[var(--ink)] antialiased selection:bg-[var(--action)]/25">
        <LandingNavbar onOpenAuth={openAuth} />

        {/* Aviso si el login se cerro porque Calendar no quedo vinculado (spec 009, C9) */}
        <CalendarLinkNotice />

        <main>
          {/* 1. Hero: titular y el teléfono con «Un día en la app» */}
          <HeroSection onOpenAuth={openAuth} />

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
        </main>

        <LandingFooter onOpenAuth={openAuth} />

        {/* Login: unico acceso, con Google */}
        <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
      </div>
    </MotionConfig>
  );
};

/**
 * Si se entra con un ancla (`/#para-quienes`), el navegador intenta saltar antes de que React pinte la landing y se queda
 * arriba. Al montarse se salta a la sección a mano (spec 022, casos límite).
 */
function useScrollToHashOnMount(): void {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const frame = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, []);
}
