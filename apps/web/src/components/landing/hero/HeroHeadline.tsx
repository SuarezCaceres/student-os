import React, { useMemo } from 'react';
import { motion, type Variants } from 'motion/react';
import { EASE, L } from '../landingTheme';

export const HEADLINE = 'Menos caos manual. Más tiempo para crecer.';
export const ACCENT_WORD = 'crecer';

const headlineV: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } };

/** Con «reducir movimiento» las palabras no se desenfocan ni se desplazan (C6). */
const wordV = (reduce: boolean): Variants => ({
  hidden: reduce ? { opacity: 1 } : { opacity: 0, y: '0.35em', filter: 'blur(10px)' },
  show: reduce ? { opacity: 1 } : { opacity: 1, y: '0em', filter: 'blur(0px)', transition: { duration: 0.9, ease: EASE } },
});

const normalize = (w: string) => w.toLowerCase().replace(/[^a-záéíóúñü0-9]/g, '');

/** Palabra destacada: cursiva con un subrayado a mano en menta que se dibuja tras el titular. */
const AccentWord: React.FC<{ word: string; reduce: boolean }> = ({ word, reduce }) => (
  <em className="relative inline-block pr-[0.04em] italic">
    {word}
    <svg aria-hidden="true" viewBox="0 0 300 24" preserveAspectRatio="none" className="pointer-events-none absolute -bottom-[0.14em] left-[-2%] h-[0.3em] w-[104%] overflow-visible">
      <motion.path
        d="M3 15 C 55 7, 105 19, 158 12 S 255 6, 297 11"
        fill="none"
        stroke={L.mint}
        strokeWidth={4.5}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        initial={reduce ? false : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.9, delay: 1.1, ease: EASE }}
      />
    </svg>
  </em>
);

/** Titular del Hero: aparece palabra por palabra, como el diseño de referencia. */
export const HeroHeadline: React.FC<{ reduce: boolean }> = ({ reduce }) => {
  const words = useMemo(() => HEADLINE.split(/\s+/), []);
  const variants = wordV(reduce);
  return (
    <motion.h1
      variants={headlineV}
      className="mt-7 text-balance font-serif text-[2.65rem] font-normal leading-[1.04] tracking-[-0.025em] text-[var(--l-paper)] sm:text-6xl sm:leading-[0.98] lg:text-[4.1rem] xl:text-[4.6rem]"
    >
      {words.map((w, i) => (
        <React.Fragment key={`${w}-${i}`}>
          <motion.span variants={variants} className="inline-block">
            {normalize(w) === ACCENT_WORD ? <AccentWord word={w} reduce={reduce} /> : w}
          </motion.span>
          {i < words.length - 1 ? ' ' : null}
        </React.Fragment>
      ))}
    </motion.h1>
  );
};
