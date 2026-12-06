import React, { Children } from 'react';
import { motion, useReducedMotion, type Variants } from 'motion/react';

interface AnimatedGroupProps {
  children: React.ReactNode;
  className?: string;
  /** `container` orquesta (p. ej. `staggerChildren`); `item` se aplica a cada hijo directo. */
  variants: { container: Variants; item: Variants };
}

/**
 * Anima la entrada de sus hijos directos de forma escalonada. Con «reducir movimiento» activo en el sistema
 * renderiza los hijos tal cual, sin desenfoque ni desplazamiento.
 */
export const AnimatedGroup: React.FC<AnimatedGroupProps> = ({ children, className, variants }) => {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return <div className={className}>{children}</div>;

  return (
    <motion.div initial="hidden" animate="visible" variants={variants.container} className={className}>
      {Children.map(children, (child) => (
        <motion.div variants={variants.item}>{child}</motion.div>
      ))}
    </motion.div>
  );
};
