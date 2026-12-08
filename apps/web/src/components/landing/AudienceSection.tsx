import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { EASE } from './landingTheme';
import { Reveal } from './motion/Reveal';
import { AUDIENCE_PROFILES } from './sections/audienceProfiles';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--action)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]';

/**
 * «Para quiénes» (spec 022, C11): perfiles en pestañas accesibles (← → Inicio Fin cambian y enfocan la pestaña), cada uno
 * con su día de ejemplo en StudentOS.
 */
export const AudienceSection: React.FC = () => {
  const [selected, setSelected] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const profile = AUDIENCE_PROFILES[selected];

  const select = (i: number) => {
    const n = AUDIENCE_PROFILES.length;
    const next = (i + n) % n;
    setSelected(next);
    tabs.current[next]?.focus();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const keys: Record<string, () => void> = {
      ArrowRight: () => select(selected + 1),
      ArrowLeft: () => select(selected - 1),
      Home: () => select(0),
      End: () => select(AUDIENCE_PROFILES.length - 1),
    };
    if (!keys[e.key]) return;
    e.preventDefault();
    keys[e.key]();
  };

  return (
    <Reveal as="section" id="para-quienes" aria-labelledby="para-quienes-title" className="relative scroll-mt-20 border-t border-[var(--line)] py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <h2 id="para-quienes-title" className="max-w-3xl text-balance font-serif text-4xl font-normal leading-[1.05] tracking-[-0.02em] text-[var(--l-paper)] sm:text-5xl">
          Hecho para semanas que no caben en una agenda.
        </h2>

        <div role="tablist" aria-label="Perfiles" onKeyDown={onKeyDown} className="mt-10 grid grid-cols-3 gap-1 rounded-2xl border border-[var(--line-strong)] p-1 sm:inline-flex sm:rounded-full">
          {AUDIENCE_PROFILES.map((p, i) => (
            <button
              key={p.id}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`perfil-tab-${p.id}`}
              aria-selected={i === selected}
              aria-controls={`perfil-panel-${p.id}`}
              tabIndex={i === selected ? 0 : -1}
              onClick={() => setSelected(i)}
              className={`relative min-h-[44px] rounded-xl px-2 py-1.5 text-[13px] leading-tight transition-colors sm:shrink-0 sm:whitespace-nowrap sm:rounded-full sm:px-4 sm:text-sm motion-reduce:transition-none ${focusRing} ${
                i === selected ? 'text-[var(--bg)]' : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              {i === selected && <motion.span layoutId="perfil-activo" className="absolute inset-0 rounded-xl bg-[var(--l-paper)] sm:rounded-full" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
              <span className="relative">{p.tab}</span>
            </button>
          ))}
        </div>

        {/* Al cambiar de perfil el panel nuevo entra con un fundido; sin animación de salida, para que el cambio sea inmediato. */}
        <motion.div
          key={profile.id}
          role="tabpanel"
          id={`perfil-panel-${profile.id}`}
          aria-labelledby={`perfil-tab-${profile.id}`}
          tabIndex={0}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE }}
          className={`mt-10 grid gap-10 rounded-[24px] lg:grid-cols-[1fr_1.2fr] lg:gap-16 ${focusRing}`}
        >
          <div>
            <h3 className="text-balance font-serif text-3xl font-normal leading-tight text-[var(--l-paper)]">{profile.title}</h3>
            <p className="mt-4 max-w-md text-pretty text-base leading-relaxed text-[var(--muted)] sm:text-lg">{profile.description}</p>
          </div>
          <ol aria-label={`Un día de ejemplo: ${profile.tab}`} className="flex flex-col">
            {profile.day.map((d) => (
              <li key={d.time} className="grid grid-cols-[3.5rem_1fr] gap-4 border-t border-[var(--line)] py-4 last:border-b">
                <span className="pt-0.5 font-mono text-sm text-[var(--l-dim)]">{d.time}</span>
                <span>
                  <span className="block text-base text-[var(--ink)]">{d.action}</span>
                  <span className="text-sm text-[var(--l-dim)]">{d.module}</span>
                </span>
              </li>
            ))}
          </ol>
        </motion.div>
      </div>
    </Reveal>
  );
};
