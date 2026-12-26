import React, { useCallback, useEffect, useId, useState } from 'react';
import { BatteryMedium, Check, CheckCircle2, Flame, Palmtree, Plus, Save, X, Zap } from 'lucide-react';
import type {
  GymRoutine,
  LearningResource,
  ReflectionMood,
  UniversityAssignment,
  WeeklyReflection,
} from '../../types';
import type { NavTab } from '../layout/Navbar';
import { triggerConfetti } from '../../utils/confetti';
import { SEMESTER_WEEKS, weeksUpTo } from '../../utils/semesterWeek';
import { SectionHeader } from '../common/SectionHeader';
import { ModalShell } from '../common/ModalShell';
import { FreeWeekCelebrationCard } from './FreeWeekCelebrationCard';
import { NoteEditorModal } from './NoteEditorModal';
import { SemesterStartField } from './SemesterStartField';
import { WeekBar } from './WeekBar';
import { SourcesGrid } from './cards/SourcesGrid';
import { WeekNoteCard } from './cards/WeekNoteCard';

interface LearningViewProps {
  currentAcademicWeek: number;
  /** Inicio del semestre `AAAA-MM-DD`; de aquí sale `currentAcademicWeek` (spec 020). */
  semesterStartDate?: string;
  onSetSemesterStart?: (iso: string) => void;
  assignments: UniversityAssignment[];
  gymRoutines: GymRoutine[];
  weeklyReflections?: { [week: number]: WeeklyReflection };
  onSaveReflection: (reflection: WeeklyReflection) => void;
  onNavigateTab?: (tab: NavTab) => void;
}

interface WeekDraftPatch {
  learnings?: string;
  keyConcepts?: string[];
  resources?: LearningResource[];
  mood?: ReflectionMood;
}

const MOOD_OPTIONS: Array<{
  id: ReflectionMood;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'increible', label: 'Con energía', Icon: Flame },
  { id: 'productivo', label: 'Enfocado', Icon: Zap },
  { id: 'despejado', label: 'En calma', Icon: Palmtree },
  { id: 'cansado', label: 'Cansado', Icon: BatteryMedium },
];

// Referencias estables para una semana sin datos: un `[]` nuevo en cada render invalidaría los `useCallback`.
const NO_CONCEPTS: string[] = [];
const NO_RESOURCES: LearningResource[] = [];

export const LearningView: React.FC<LearningViewProps> = ({
  currentAcademicWeek,
  semesterStartDate,
  onSetSemesterStart,
  assignments,
  weeklyReflections = {},
  onSaveReflection,
  onNavigateTab,
}) => {
  const uid = useId();

  const [selectedWeek, setSelectedWeek] = useState<number>(currentAcademicWeek);
  const [prevCurrentWeek, setPrevCurrentWeek] = useState<number>(currentAcademicWeek);
  const [draftsByWeek, setDraftsByWeek] = useState<Record<number, WeekDraftPatch>>({});
  const [isSavedRecently, setIsSavedRecently] = useState<boolean>(false);
  const [isConsolidateOpen, setIsConsolidateOpen] = useState<boolean>(false);
  const [isNoteOpen, setIsNoteOpen] = useState<boolean>(false);
  const [newConceptInput, setNewConceptInput] = useState<string>('');

  // Si la semana actual cambia (se fijó la fecha de inicio, llegó otro día o otro dispositivo), se sigue.
  if (prevCurrentWeek !== currentAcademicWeek) {
    setPrevCurrentWeek(currentAcademicWeek);
    setSelectedWeek(currentAcademicWeek);
  }

  const saved = weeklyReflections[selectedWeek];
  const patch = draftsByWeek[selectedWeek];

  const learnings = patch?.learnings ?? saved?.learnings ?? '';
  const keyConcepts = patch?.keyConcepts ?? saved?.keyConcepts ?? NO_CONCEPTS;
  const resources = patch?.resources ?? saved?.resources ?? NO_RESOURCES;
  const mood: ReflectionMood = patch?.mood ?? saved?.mood ?? 'productivo';

  const hasUnsavedChanges = Boolean(
    patch &&
      ((patch.learnings !== undefined && patch.learnings !== (saved?.learnings ?? '')) ||
        (patch.keyConcepts !== undefined &&
          JSON.stringify(patch.keyConcepts) !== JSON.stringify(saved?.keyConcepts ?? [])) ||
        (patch.resources !== undefined &&
          JSON.stringify(patch.resources) !== JSON.stringify(saved?.resources ?? [])) ||
        (patch.mood !== undefined && patch.mood !== (saved?.mood ?? 'productivo')))
  );

  const updatePatch = useCallback(
    (next: WeekDraftPatch) => {
      setDraftsByWeek((prev) => ({ ...prev, [selectedWeek]: { ...prev[selectedWeek], ...next } }));
    },
    [selectedWeek]
  );

  // Semana libre
  const weekAssignments = assignments.filter((a) => a.week === selectedWeek);
  const isFreeWeek = weekAssignments.length > 0 && weekAssignments.every((a) => a.status === 'entregado');

  const handleConfirmSave = useCallback(() => {
    const reflection: WeeklyReflection = {
      week: selectedWeek,
      learnings: learnings.trim(),
      keyConcepts,
      resources,
      gymReflection: saved?.gymReflection,
      mood,
      updatedAt: new Date().toISOString().split('T')[0],
    };
    onSaveReflection(reflection);
    setDraftsByWeek((prev) => {
      const next = { ...prev };
      delete next[selectedWeek];
      return next;
    });
    setIsConsolidateOpen(false);
    setIsSavedRecently(true);
    setTimeout(() => setIsSavedRecently(false), 2400);
    triggerConfetti();
  }, [selectedWeek, learnings, keyConcepts, resources, mood, saved, onSaveReflection]);

  // Ctrl/Cmd + S abre el pop-up de guardado
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setIsConsolidateOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleAddConcept = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newConceptInput.trim().replace(/^#+/, '').trim();
    if (!cleaned) return;
    const exists = keyConcepts.some((c) => c.replace(/^#+/, '').toLowerCase() === cleaned.toLowerCase());
    if (!exists) updatePatch({ keyConcepts: [...keyConcepts, cleaned] });
    setNewConceptInput('');
  };

  const weekHasNotes = (w: number): boolean => {
    const wSaved = weeklyReflections[w];
    const wPatch = draftsByWeek[w];
    return Boolean(
      wPatch?.learnings?.trim() || wSaved?.learnings?.trim() || (wPatch?.resources?.length ?? wSaved?.resources?.length ?? 0) > 0
    );
  };

  const highestWeekWithData = Math.max(
    0,
    ...Object.keys(weeklyReflections).map(Number),
    ...Object.keys(draftsByWeek).map(Number),
    currentAcademicWeek
  );
  const weeks = weeksUpTo(highestWeekWithData);
  const documentedCount = weeks.filter(weekHasNotes).length;

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Aprendizaje"
        badge={<span className="t-badge t-badge-accent t-num">Semana {selectedWeek}</span>}
        subtitle="Tu nota y tus fuentes de la semana, en un solo lugar."
        actions={
          <button
            type="button"
            onClick={() => setIsConsolidateOpen(true)}
            className={`t-btn min-h-[44px] transition-all cursor-pointer ${
              isSavedRecently
                ? 't-btn-secondary !text-[var(--ok)] !border-[var(--ok)]'
                : hasUnsavedChanges
                  ? 't-btn-primary shadow-sm'
                  : 't-btn-secondary text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
            title="Guardar y consolidar semana (Atajo: Ctrl + S)"
            aria-label={`${isSavedRecently ? '¡Guardado!' : hasUnsavedChanges ? `Guardar semana ${selectedWeek}` : `Semana ${selectedWeek} al día`} · Guardar reflexiones de la semana ${selectedWeek}`}
          >
            {isSavedRecently ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-[var(--ok)]" />
                <span className="font-medium text-xs sm:text-sm">¡Guardado!</span>
              </>
            ) : hasUnsavedChanges ? (
              <>
                <Save className="w-4 h-4" />
                <span className="font-medium text-xs sm:text-sm">
                  Guardar semana <span className="t-num">{selectedWeek}</span>
                </span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span className="font-medium text-xs sm:text-sm">
                  Semana <span className="t-num">{selectedWeek}</span> al día
                </span>
              </>
            )}
          </button>
        }
      />

      <section className="t-card p-4 space-y-3" aria-label="Semestre académico">
        <SemesterStartField
          value={semesterStartDate}
          week={currentAcademicWeek}
          onSave={(iso) => onSetSemesterStart?.(iso)}
        />
        <div className="flex items-center justify-between gap-2 text-xs font-mono text-[var(--muted)]">
          <span className="font-semibold text-[var(--ink)]">Línea de tiempo</span>
          <span>
            <strong className="text-[var(--ink)] t-num">{documentedCount}</strong> de {Math.max(SEMESTER_WEEKS, weeks.length)}{' '}
            semanas documentadas
          </span>
        </div>
        <WeekBar
          weeks={weeks}
          selected={selectedWeek}
          current={currentAcademicWeek}
          hasNotes={weekHasNotes}
          onSelect={setSelectedWeek}
        />
      </section>

      {isFreeWeek && (
        <FreeWeekCelebrationCard
          week={selectedWeek}
          onNavigateGym={() => onNavigateTab?.('gym')}
          onNavigateKanban={() => onNavigateTab?.('kanban')}
        />
      )}

      <section aria-label={`Tarjetas de la semana ${selectedWeek}`} className="space-y-3">
        <SourcesGrid
          week={selectedWeek}
          resources={resources}
          leading={<WeekNoteCard week={selectedWeek} text={learnings} onOpen={() => setIsNoteOpen(true)} />}
          onAdd={(resource) => updatePatch({ resources: [...resources, resource] })}
          onDelete={(id) => updatePatch({ resources: resources.filter((r) => r.id !== id) })}
        />

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <button
            type="button"
            onClick={() => setIsConsolidateOpen(true)}
            className="px-2.5 py-1 min-h-[44px] rounded-lg border border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink)] hover:border-[var(--line-strong)] cursor-pointer transition-colors"
            title="Cambiar estado de energía"
          >
            Energía: {MOOD_OPTIONS.find((m) => m.id === mood)?.label ?? mood}
          </button>
          <button
            type="button"
            onClick={() => setIsConsolidateOpen(true)}
            className="px-2.5 py-1 min-h-[44px] rounded-lg border border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink)] hover:border-[var(--line-strong)] cursor-pointer transition-colors"
            title="Ver o editar conceptos clave"
          >
            #{keyConcepts.length} concepto{keyConcepts.length === 1 ? '' : 's'}
          </button>
        </div>
      </section>

      <NoteEditorModal
        isOpen={isNoteOpen}
        onClose={() => setIsNoteOpen(false)}
        week={selectedWeek}
        value={learnings}
        onChange={(value) => updatePatch({ learnings: value })}
      />

      <ModalShell
        isOpen={isConsolidateOpen}
        onClose={() => setIsConsolidateOpen(false)}
        maxWidth="2xl"
        badge={`Semana ${selectedWeek}`}
        icon={<Save className="w-5 h-5 text-[var(--action)]" />}
        title={`Consolidar y Guardar Semana ${selectedWeek}`}
        subtitle="Marca tu energía y tus conceptos clave. La nota y las fuentes ya están en la pantalla."
        footer={
          <div className="flex items-center justify-between gap-3 w-full">
            <button
              type="button"
              onClick={() => setIsConsolidateOpen(false)}
              className="t-btn t-btn-ghost min-h-[44px] px-4 text-xs font-medium shrink-0"
            >
              Continuar editando
            </button>
            <button
              type="button"
              onClick={handleConfirmSave}
              className="t-btn t-btn-primary min-h-[44px] min-w-0 px-5 text-xs font-medium cursor-pointer shadow-sm whitespace-normal text-center leading-tight"
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>Confirmar y Guardar Semana {selectedWeek}</span>
            </button>
          </div>
        }
      >
        <div className="space-y-6 py-1">
          <div className="space-y-2.5">
            <span className="block text-xs font-mono font-medium text-[var(--muted)]">
              ¿Cómo estuvo tu enfoque y energía en la semana {selectedWeek}?
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {MOOD_OPTIONS.map(({ id, label, Icon }) => {
                const isSelected = mood === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => updatePatch({ mood: id })}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[color-mix(in_oklab,var(--action)_14%,var(--surface))] border-[var(--action)] text-[var(--ink)] font-semibold shadow-xs'
                        : 'bg-[var(--surface-2)] border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--line-strong)]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[var(--action)]' : 'text-[var(--muted)]'}`} />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[var(--line)]">
            <label htmlFor={`${uid}-modal-concept`} className="block text-xs font-mono font-medium text-[var(--muted)]">
              Conceptos clave dominados (#{keyConcepts.length})
            </label>

            {keyConcepts.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {keyConcepts.map((concept) => {
                  const display = concept.replace(/^#+/, '').trim();
                  return (
                    <span
                      key={concept}
                      className="t-badge pl-3 pr-1 py-1 min-h-[36px] text-[var(--ink)] bg-[var(--surface-2)] border-[var(--line-strong)] flex items-center gap-1.5"
                    >
                      <span className="text-xs font-mono font-medium">#{display}</span>
                      <button
                        type="button"
                        onClick={() => updatePatch({ keyConcepts: keyConcepts.filter((c) => c !== concept) })}
                        className="w-6 h-6 min-w-[24px] min-h-[24px] rounded inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--danger)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
                        aria-label={`Eliminar concepto ${display}`}
                        title="Quitar concepto"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            <form onSubmit={handleAddConcept} className="flex gap-2">
              <input
                id={`${uid}-modal-concept`}
                type="text"
                placeholder="Escribe un concepto y pulsa Enter (ej. Sharding con Hash Key)"
                value={newConceptInput}
                onChange={(e) => setNewConceptInput(e.target.value)}
                className="t-input flex-1 min-h-[44px] text-sm"
              />
              <button type="submit" className="t-btn t-btn-secondary min-h-[44px] shrink-0 text-xs font-medium">
                <Plus className="w-4 h-4" />
                <span>Agregar</span>
              </button>
            </form>
          </div>
        </div>
      </ModalShell>
    </div>
  );
};
