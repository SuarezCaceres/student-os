import React from 'react';
import { useIsDark } from '../../hooks/useIsDark';
import { useIsDesktopWidth } from '../../hooks/useIsDesktopWidth';
import { Iphone15Pro } from './Iphone15Pro';
import { showcaseImageSrc, type ModuleId } from './modules/modulesShowcase';

interface ShowcaseImageProps {
  moduleId: ModuleId;
  /** 0 a 2. */
  step: number;
  alt: string;
}

/** Captura de una pantalla en el formato (PC o teléfono) y el tema (claro u oscuro) que le corresponden al visitante. */
export const ShowcaseImage: React.FC<ShowcaseImageProps> = ({ moduleId, step, alt }) => {
  const theme = useIsDark() ? 'dark' : 'light';
  const isDesktop = useIsDesktopWidth();

  if (isDesktop) {
    return (
      <img
        src={showcaseImageSrc(moduleId, step, 'desktop', theme)}
        alt={alt}
        width={1440}
        height={900}
        decoding="async"
        className="block h-auto w-full rounded-lg border border-[var(--line-strong)] bg-[var(--surface-2)] shadow-lg"
      />
    );
  }
  return (
    <Iphone15Pro
      src={showcaseImageSrc(moduleId, step, 'mobile', theme)}
      alt={alt}
      className="mx-auto aspect-[433/882] w-[min(190px,52vw)]"
    />
  );
};
