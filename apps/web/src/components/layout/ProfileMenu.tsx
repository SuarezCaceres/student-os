import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, ExternalLink, LogOut, Moon, RotateCcw, Sun } from 'lucide-react';

export interface ProfileMenuProps {
  isDark: boolean;
  toggleTheme: () => void;
  onResetData: () => void;
  onNavigateLanding?: () => void;
  onOpenLearning: () => void;
  onLogout?: () => void;
  currentAcademicWeek: number;
  isFreeWeek: boolean;
  hasReflectionThisWeek: boolean;
  userSession?: { name: string; email: string; avatarUrl?: string; provider?: 'google' | 'local' | 'demo' } | null;
}

const ITEM =
  'nav-motion w-full min-h-[44px] flex items-center gap-3 rounded-2xl px-3 text-left text-[14px] font-medium cursor-pointer text-[var(--glass-ink)] hover:bg-[color-mix(in_oklab,var(--glass-ink)_9%,transparent)] focus-visible:outline-2 focus-visible:outline-[var(--action)] focus-visible:outline-offset-[-2px]';

/**
 * Menu de perfil (spec 013): tema, restaurar datos, portal, semana y cerrar sesion en una hoja de cristal.
 * Va en un portal con posicion fija: un `backdrop-filter` anidado en otro no ve el contenido de la pagina.
 */
export const ProfileMenu: React.FC<ProfileMenuProps> = ({
  isDark,
  toggleTheme,
  onResetData,
  onNavigateLanding,
  onOpenLearning,
  onLogout,
  currentAcademicWeek,
  isFreeWeek,
  hasReflectionThisWeek,
  userSession,
}) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    setPos({ top: rect.bottom + 8, right: Math.max(12, window.innerWidth - rect.right) });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !triggerRef.current?.contains(t)) close(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(true);
    };
    // Solo el ancho: en movil, al ocultarse la barra de direcciones, `resize` se dispara sin que cambie el diseño.
    let lastWidth = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      close(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    menuRef.current?.querySelector<HTMLElement>('button')?.focus();
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [open, close]);

  // El menu va en un portal al final del body: salir con Tab lo cierra y devuelve el foco al avatar.
  const onMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab') return;
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button'));
    const leaving = e.shiftKey ? document.activeElement === items[0] : document.activeElement === items[items.length - 1];
    if (!leaving) return;
    e.preventDefault();
    close(true);
  };

  const run = (action: () => void) => () => {
    close(false);
    action();
  };
  const name = userSession?.name ?? 'Tu cuenta';
  const initial = (name.trim()[0] ?? 'S').toUpperCase();
  const themeLabel = isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? close(true) : setOpen(true))}
        aria-label="Menú de perfil"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className="nav-motion shrink-0 w-11 h-11 rounded-full flex items-center justify-center overflow-hidden cursor-pointer border border-[var(--glass-border)] bg-[var(--action)] text-[var(--action-ink)] text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-[var(--action)] focus-visible:outline-offset-2 active:scale-[0.96]"
      >
        {userSession?.avatarUrl ? (
          <img src={userSession.avatarUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        ) : (
          <span aria-hidden="true">{initial}</span>
        )}
      </button>

      {open &&
        pos &&
        createPortal(
          <div
            ref={menuRef}
            id={menuId}
            role="group"
            aria-label="Opciones de cuenta"
            onKeyDown={onMenuKeyDown}
            style={{ top: pos.top, right: pos.right }}
            className="glass nav-motion modal-panel-enter fixed z-50 w-[min(320px,calc(100vw-24px))] rounded-[28px] p-2"
          >
            {userSession && (
              <div className="px-3 pt-2 pb-3 mb-1 border-b border-[var(--glass-border)] min-w-0">
                <p className="text-[15px] font-semibold truncate text-[var(--glass-ink)]">{userSession.name}</p>
                <p className="text-[13px] truncate text-[var(--glass-ink-muted)]">{userSession.email}</p>
                {userSession.provider === 'google' && (
                  <p className="mt-1 flex items-center gap-1.5 text-[12px] text-[var(--glass-ink-muted)]">
                    <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[var(--ok)]" />
                    Conectado con Google
                  </p>
                )}
              </div>
            )}
            <button type="button" className={ITEM} onClick={run(onOpenLearning)}>
              <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="flex-1">Semana {currentAcademicWeek}</span>
              <span className="text-[13px] font-normal text-[var(--glass-ink-muted)]">
                {isFreeWeek ? 'Libre' : !hasReflectionThisWeek ? 'Pendiente' : ''}
              </span>
            </button>
            <button type="button" className={ITEM} onClick={toggleTheme} aria-label={themeLabel}>
              {isDark ? <Sun className="w-4 h-4 shrink-0" aria-hidden="true" /> : <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />}
              <span>{isDark ? 'Modo claro' : 'Modo oscuro'}</span>
            </button>
            <button
              type="button"
              className={ITEM}
              onClick={run(() => {
                if (window.confirm('¿Quieres volver a cargar los datos de ejemplo?')) onResetData();
              })}
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Restaurar datos de ejemplo</span>
            </button>
            {onNavigateLanding && (
              <button type="button" className={ITEM} onClick={run(onNavigateLanding)}>
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Portal de StudentOS</span>
              </button>
            )}
            {onLogout && (
              <button
                type="button"
                className={`${ITEM} mt-1 border-t border-[var(--glass-border)] rounded-t-none pt-0.5`}
                onClick={run(onLogout)}
              >
                <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Cerrar sesión</span>
              </button>
            )}
          </div>,
          document.body,
        )}
    </>
  );
};
