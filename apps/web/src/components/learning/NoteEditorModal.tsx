import React, { useId, useRef, useState } from 'react';
import { Check, Copy, GraduationCap, Lightbulb, Sparkles, Wrench } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';

interface FeynmanPrompt {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  template: string;
}

const FEYNMAN_PROMPTS: FeynmanPrompt[] = [
  { id: 'simple', label: 'Explicación simple a un colega', icon: Lightbulb, template: '💡 En palabras simples a un compañero:\n' },
  { id: 'bug', label: 'Desafío técnico superado', icon: Wrench, template: '🛠️ Desafío técnico o bug que resolví:\n' },
  { id: 'analogy', label: 'Analogía del mundo real', icon: Sparkles, template: '⚡ Analogía del mundo real:\n' },
  { id: 'exam', label: 'Pregunta típica de examen', icon: GraduationCap, template: '🎯 Si esto viniera en el examen, respondería:\n' },
];

interface NoteEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  week: number;
  value: string;
  onChange: (value: string) => void;
}

/** Editor de la nota de la semana: el texto largo y los prompts Feynman viven aquí, no en la pantalla principal. */
export const NoteEditorModal: React.FC<NoteEditorModalProps> = ({ isOpen, onClose, week, value, onChange }) => {
  const uid = useId();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [copied, setCopied] = useState(false);

  const insertPrompt = (prompt: FeynmanPrompt) => {
    const prefix = value.trim() ? `${value.trim()}\n\n` : '';
    const next = `${prefix}${prompt.template}`;
    onChange(next);
    const el = textareaRef.current;
    if (el) {
      el.focus();
      el.setSelectionRange(next.length, next.length);
    }
  };

  const copy = async () => {
    if (!value.trim()) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Sin permiso del portapapeles: no hay nada más que hacer.
    }
  };

  const words = value.trim() ? value.trim().split(/\s+/).length : 0;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="2xl"
      badge={`Semana ${week}`}
      title="Nota de la semana"
      subtitle="Escribe con tus palabras lo que aprendiste. Se guarda al pulsar «Guardar semana»."
      footer={
        <div className="flex items-center justify-between gap-3 w-full">
          <span className="text-xs font-mono text-[var(--muted)] t-num">{words} palabras</span>
          <button type="button" onClick={onClose} className="t-btn t-btn-primary min-h-[44px] px-5 text-xs font-medium cursor-pointer">
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>Listo</span>
          </button>
        </div>
      }
    >
      <div className="space-y-3 py-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono text-[var(--muted)] font-medium mr-1">Prompts Feynman:</span>
          {FEYNMAN_PROMPTS.map((prompt) => {
            const Icon = prompt.icon;
            return (
              <button
                key={prompt.id}
                type="button"
                onClick={() => insertPrompt(prompt)}
                className="min-h-[44px] px-2.5 py-1 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--line-strong)] transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Icon className="w-3.5 h-3.5 text-[var(--action)] shrink-0" />
                <span>{prompt.label}</span>
              </button>
            );
          })}
        </div>

        <label htmlFor={`${uid}-note`} className="sr-only">
          Nota de aprendizaje de la semana {week}
        </label>
        <textarea
          id={`${uid}-note`}
          ref={textareaRef}
          rows={10}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Escribe libremente lo que aprendiste esta semana: conceptos, arquitectura, notas de clase o bugs resueltos."
          className="t-input min-h-[240px] resize-y font-sans text-base leading-relaxed p-4"
        />

        {value.trim() && (
          <button
            type="button"
            onClick={copy}
            className="t-btn t-btn-ghost min-h-[44px] px-2.5 text-xs text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
            aria-label="Copiar nota de la semana"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[var(--ok)]" /> : <Copy className="w-3.5 h-3.5" />}
            <span className={copied ? 'text-[var(--ok)]' : undefined}>{copied ? 'Copiado' : 'Copiar'}</span>
          </button>
        )}
      </div>
    </ModalShell>
  );
};
