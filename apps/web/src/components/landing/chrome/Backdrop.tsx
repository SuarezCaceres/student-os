import React from 'react';
import { L, alpha } from '../landingTheme';

const fadeY = 'linear-gradient(to bottom, transparent, #000 18%, #000 82%, transparent)';

/**
 * Fondo del Hero (spec 022), como el diseño de referencia: rayado de cuaderno contable, doble margen rojo en
 * escritorio, dos resplandores (menta y ámbar), grano y un fundido hacia el fondo de la página. Todo decorativo.
 */
export const Backdrop: React.FC = () => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
    <div
      className="absolute inset-0"
      style={{
        backgroundImage:
          'repeating-linear-gradient(to bottom, transparent 0px, transparent 43px, rgba(242,239,232,0.045) 43px, rgba(242,239,232,0.045) 44px)',
        maskImage: 'radial-gradient(ellipse 80% 70% at 55% 38%, #000 25%, transparent 78%)',
        WebkitMaskImage: 'radial-gradient(ellipse 80% 70% at 55% 38%, #000 25%, transparent 78%)',
      }}
    />
    <div className="absolute inset-y-0 left-1/2 hidden w-full max-w-7xl -translate-x-1/2 lg:block">
      <div className="absolute inset-y-0 left-3 w-px bg-[var(--l-margin)]/25" style={{ maskImage: fadeY, WebkitMaskImage: fadeY }} />
      <div className="absolute inset-y-0 left-[16px] w-px bg-[var(--l-margin)]/15" style={{ maskImage: fadeY, WebkitMaskImage: fadeY }} />
    </div>
    <div
      className="absolute -right-[18%] top-[2%] h-[46rem] w-[46rem] rounded-full"
      style={{ background: `radial-gradient(closest-side, ${alpha(L.mint, 0.13)}, ${alpha(L.mint, 0)} 72%)` }}
    />
    <div
      className="absolute -left-[12%] -top-[22%] h-[38rem] w-[38rem] rounded-full"
      style={{ background: `radial-gradient(closest-side, ${alpha(L.amber, 0.07)}, ${alpha(L.amber, 0)} 72%)` }}
    />
    <svg className="absolute inset-0 h-full w-full opacity-[0.14] mix-blend-soft-light">
      <filter id="landing-grain">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#landing-grain)" />
    </svg>
    <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-[var(--bg)]" />
  </div>
);
