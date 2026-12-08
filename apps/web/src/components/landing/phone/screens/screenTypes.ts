export interface ScreenProps {
  /**
   * Si la pantalla anima su secuencia interna (pulsar, deslizar, marcar…). Sin `play` (movimiento reducido o uso estático
   * en «Para qué sirve») se pinta directamente su estado final.
   */
  play: boolean;
}
