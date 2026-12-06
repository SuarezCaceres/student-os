import React, { useId, useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { LearningResource, ResourceCategory, ResourceType } from '../../../types';
import { RESOURCE_CATEGORIES } from './cardCatalog';
import { detectFromUrl, suggestCategoryFromTitle } from './sourceDetection';

interface AddSourceFormProps {
  week: number;
  onAdd: (resource: LearningResource) => void;
  onCancel: () => void;
}

/**
 * Formulario «Agregar Fuente a la Semana». La autodetección de plataforma y de categoría
 * (la misma que tenía `LearningView` antes de la spec 018) vive en `sourceDetection.ts`.
 */
export const AddSourceForm: React.FC<AddSourceFormProps> = ({ week, onAdd, onCancel }) => {
  const uid = useId();
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [type, setType] = useState<ResourceType>('youtube');
  const [category, setCategory] = useState<ResourceCategory>('general');
  const [notes, setNotes] = useState('');

  // Al pegar un enlace se sugieren la plataforma y la categoría (ver sourceDetection.ts)
  const handleUrlChange = (value: string) => {
    setUrl(value);
    const found = detectFromUrl(value);
    if (found.type) setType(found.type);
    if (found.category) setCategory(found.category);
  };

  // Por el título solo se sugiere mientras la categoría siga en «General»
  const handleTitleChange = (value: string) => {
    setTitle(value);
    const suggested = suggestCategoryFromTitle(value);
    if (category === 'general' && suggested) setCategory(suggested);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    onAdd({
      id: `res-${Date.now()}`,
      title: cleanTitle,
      url: url.trim() || undefined,
      type,
      category,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="border border-[var(--line-strong)] rounded-xl bg-[var(--surface-2)] p-4 space-y-3 animate-in fade-in duration-150"
    >
      <div className="font-semibold text-xs font-mono text-[var(--ink)] flex items-center gap-1.5">
        <Sparkles className="w-3.5 h-3.5 text-[var(--action)]" />
        <span>Agregar Fuente a la Semana {week}</span>
      </div>

      <div>
        <label htmlFor={`${uid}-title`} className="block text-xs font-mono font-medium text-[var(--muted)] mb-1">
          Título del recurso *
        </label>
        <input
          id={`${uid}-title`}
          type="text"
          required
          placeholder="Ej. Prompts avanzados en Claude Code o Sharding en MongoDB"
          value={title}
          onChange={(e) => handleTitleChange(e.target.value)}
          className="t-input min-h-[42px] text-sm bg-[var(--surface)]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor={`${uid}-type`} className="block text-xs font-mono font-medium text-[var(--muted)] mb-1">
            Plataforma o Formato
          </label>
          <select
            id={`${uid}-type`}
            value={type}
            onChange={(e) => setType(e.target.value as ResourceType)}
            className="t-input min-h-[42px] text-sm bg-[var(--surface)] cursor-pointer"
          >
            <option value="youtube">YouTube</option>
            <option value="tiktok">TikTok</option>
            <option value="instagram">Instagram Reel</option>
            <option value="documentacion">Documentación Oficial</option>
            <option value="articulo">Artículo / Blog Técnico</option>
            <option value="libro">Libro / PDF</option>
            <option value="texto">Apunte propio</option>
          </select>
        </div>

        <div>
          <label htmlFor={`${uid}-cat`} className="block text-xs font-mono font-medium text-[var(--muted)] mb-1">
            Categoría Temática
          </label>
          <select
            id={`${uid}-cat`}
            value={category}
            onChange={(e) => setCategory(e.target.value as ResourceCategory)}
            className="t-input min-h-[42px] text-sm bg-[var(--surface)] cursor-pointer font-sans"
          >
            {RESOURCE_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.emoji} {cat.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor={`${uid}-url`} className="block text-xs font-mono font-medium text-[var(--muted)] mb-1">
          Enlace URL (YouTube, TikTok o Instagram)
        </label>
        <input
          id={`${uid}-url`}
          type="url"
          placeholder="https://www.instagram.com/reel/... o https://www.tiktok.com/@..."
          value={url}
          onChange={(e) => handleUrlChange(e.target.value)}
          className="t-input min-h-[42px] text-sm bg-[var(--surface)]"
        />
      </div>

      <div>
        <label htmlFor={`${uid}-notes`} className="block text-xs font-mono font-medium text-[var(--muted)] mb-1">
          Minuto o apunte clave (opcional)
        </label>
        <input
          id={`${uid}-notes`}
          type="text"
          placeholder="Ej. Min 02:15 explica cómo crear tools personalizadas"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="t-input min-h-[42px] text-sm bg-[var(--surface)]"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <button type="button" onClick={onCancel} className="t-btn t-btn-ghost min-h-[38px] px-3 text-xs">
          Cancelar
        </button>
        <button type="submit" className="t-btn t-btn-primary min-h-[38px] px-4 text-xs font-medium">
          Guardar Fuente
        </button>
      </div>
    </form>
  );
};
