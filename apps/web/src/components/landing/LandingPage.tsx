import React, { useState } from 'react';
import { MotionConfig } from 'motion/react';
import { LandingNavbar } from './LandingNavbar';
import { HeroSection } from './HeroSection';
import { BelowFoldPending } from './BelowFoldPending';
import { useLandingTheme } from './landingTheme';
import { useBelowFold } from './useBelowFold';
import { AuthModal } from '../auth/AuthModal';
import { CalendarLinkNotice } from '../auth/CalendarLinkNotice';
import { getSupabase } from '../../services/supabase';

/**
 * Landing publica: es lo unico que se ve sin sesion. El unico acceso es «Continuar con Google» (spec 009): no hay registro
 * con correo, ni demo, ni modo sin cuenta. Al volver de Google con la sesion iniciada, `App.tsx` entra a la app solo.
 * Tiene paleta propia, siempre oscura (spec 022): `useLandingTheme` la activa en <html> solo mientras se ve.
 */
export const LandingPage: React.FC = () => {
  useLandingTheme();
  const { content, failed, retry, reserveHeight } = useBelowFold();
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const openAuth = () => {
    // Quien abre el acceso va a necesitar Supabase: se adelanta su descarga. Si falla, lo explica el botón de Google.
    getSupabase().catch(() => undefined);
    setIsAuthOpen(true);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="landing-font min-h-screen overflow-x-clip bg-[var(--bg)] text-[var(--ink)] antialiased selection:bg-[var(--action)]/25">
        <LandingNavbar onOpenAuth={openAuth} />

        {/* Aviso si el login se cerro porque Calendar no quedo vinculado (spec 009, C9) */}
        <CalendarLinkNotice />

        <main>
          {/* 1. Hero: titular y el teléfono con «Un día en la app» */}
          <HeroSection onOpenAuth={openAuth} />

          {/* 2 a 6. Las secciones llegan después del primer pintado */}
          {content ? <content.LandingSections /> : <BelowFoldPending failed={failed} onRetry={retry} reserveHeight={reserveHeight} />}
        </main>

        {content && <content.LandingFooter onOpenAuth={openAuth} />}

        {/* Login: unico acceso, con Google */}
        <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
      </div>
    </MotionConfig>
  );
};
