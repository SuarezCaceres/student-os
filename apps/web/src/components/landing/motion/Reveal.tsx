import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { EASE } from '../landingTheme';

type RevealTag = 'section' | 'footer' | 'div';

interface RevealProps extends Omit<React.HTMLAttributes<HTMLElement>, 'onAnimationStart' | 'onDrag' | 'onDragStart' | 'onDragEnd'> {
  as?: RevealTag;
  delay?: number;
  children: React.ReactNode;
}

const TAGS = { section: motion.section, footer: motion.footer, div: motion.div } as const;

/**
 * Aparición al hacer scroll (spec 022, C7): sube y se funde la primera vez que llega a la pantalla y no vuelve a
 * ocultarse. Con «reducir movimiento» se pinta ya visible, sin animar (C6). `data-reveal` lo usan las pruebas.
 */
export const Reveal: React.FC<RevealProps> = ({ as = 'div', delay = 0, children, ...rest }) => {
  const reduce = useReducedMotion();
  if (reduce) {
    const Tag = as;
    return (
      <Tag data-reveal="static" {...rest}>
        {children}
      </Tag>
    );
  }
  const Tag = TAGS[as];
  return (
    <Tag
      data-reveal="motion"
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some', margin: '0px 0px -12% 0px' }}
      transition={{ duration: 0.8, ease: EASE, delay }}
      {...rest}
    >
      {children}
    </Tag>
  );
};
