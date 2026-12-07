import React, { useState } from 'react';
import { ArrowRight, ArrowLeft, CheckCircle2, Clock, Flag, Hourglass, GripVertical } from 'lucide-react';
import type { KanbanItem, KanbanStatus, Priority } from '../../types';
import { triggerConfetti } from '../../utils/confetti';
import { PRIORITY_OPTIONS, STATUS_OPTIONS, statusColor } from '../../utils/kanbanOptions';
import { CategoryBadge, PriorityBadge } from './KanbanBadges';
import { KanbanCardMenu } from './KanbanCardMenu';
import { KanbanAssignees } from './KanbanAssignees';
import { KanbanFieldSelect } from './KanbanFieldSelect';
import { KanbanSubtasks } from './KanbanSubtasks';

/** En pantallas táctiles la pulsación larga competiría con el gesto de deslizar (spec 021). */
const coarsePointer = () => window.matchMedia?.('(pointer: coarse)').matches === true;

export interface KanbanCardProps {
  item: KanbanItem;
  status: KanbanStatus;
  onUpdateStatus: (id: string, newStatus: KanbanStatus) => void;
  onDeleteItem: (id: string) => void;
  onUpdateItem: (updated: KanbanItem) => void;
}

const StatusValue: React.FC<{ id: KanbanStatus }> = ({ id }) => {
  const option = STATUS_OPTIONS.find((o) => o.id === id);
  return (
    <span className="inline-flex items-center gap-2">
      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: option?.dotColor }} aria-hidden="true" />
      <span>{option?.label ?? id}</span>
    </span>
  );
};

export const KanbanCard: React.FC<KanbanCardProps> = ({
  item,
  status,
  onUpdateStatus,
  onDeleteItem,
  onUpdateItem,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  // Qué desplegables o menús están abiertos. Mientras haya uno, la tarjeta no se arrastra y sube de capa (spec 016, C6).
  const [openPopovers, setOpenPopovers] = useState<Record<string, boolean>>({});
  const popoverOpen = Object.values(openPopovers).some(Boolean);
  const trackPopover = (key: string) => (open: boolean) => setOpenPopovers((prev) => ({ ...prev, [key]: open }));

  const handlePriorityChange = (priority: Priority) => onUpdateItem({ ...item, priority });

  const handleStatusChange = (next: KanbanStatus) => {
    if (next === 'done') triggerConfetti();
    onUpdateStatus(item.id, next);
  };

  return (
    <article
      draggable={!popoverOpen && !coarsePointer()}
      onDragStart={(e) => {
        setIsDragging(true);
        e.dataTransfer.setData('text/plain', item.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      onDragEnd={() => setIsDragging(false)}
      style={{ borderTop: `3px solid ${statusColor(status)}`, ...(isDragging ? { borderColor: 'var(--action)' } : null) }}
      className={`t-card t-card-lift group relative p-4 shadow-md cursor-grab active:cursor-grabbing ${
        popoverOpen ? 'z-20' : ''
      } ${isDragging ? 'opacity-50 scale-[0.985] border-[var(--action)]' : ''}`}
    >
      {/* Top Row: Grip, Category Badge, Actions menu */}
      <div className="flex items-start justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          <GripVertical
            className="w-4 h-4 text-[var(--muted)] shrink-0"
            aria-hidden="true"
          />
          <CategoryBadge category={item.category} />
        </div>

        <KanbanCardMenu
          label={`Acciones de la tarea: ${item.title}`}
          deleteLabel={`Eliminar tarea: ${item.title}`}
          onDelete={() => onDeleteItem(item.id)}
          onOpenChange={trackPopover('menu')}
        />
      </div>

      {/* Title */}
      <h3 className="text-[15px] font-medium text-[var(--ink)] leading-snug">
        {item.title}
      </h3>

      {/* Optional Description */}
      {item.description && (
        <p className="text-[14px] text-[var(--muted)] mt-1 line-clamp-2 leading-relaxed">
          {item.description}
        </p>
      )}

      {/* Optional Tags */}
      {item.tags && item.tags.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap mt-2">
          {item.tags.map((t) => (
            <span
              key={t}
              className="text-[13px] font-medium text-[var(--action)]"
            >
              #{t.replace(/^#/, '')}
            </span>
          ))}
        </div>
      )}

      {/* Priority & Status: editable rows (spec 016) */}
      <div className="mt-2.5 -mb-1">
        <KanbanFieldSelect
          label="Prioridad"
          icon={<Flag className="w-4 h-4" aria-hidden="true" />}
          value={item.priority}
          options={PRIORITY_OPTIONS}
          onChange={handlePriorityChange}
          renderValue={(p) => <PriorityBadge priority={p} />}
          renderOption={(o) => <PriorityBadge priority={o.id} />}
          onOpenChange={trackPopover('priority')}
        />
        <KanbanFieldSelect
          label="Estado"
          icon={<Hourglass className="w-4 h-4" aria-hidden="true" />}
          value={status}
          options={STATUS_OPTIONS}
          onChange={handleStatusChange}
          renderValue={(id) => <StatusValue id={id} />}
          renderOption={(o) => <StatusValue id={o.id} />}
          onOpenChange={trackPopover('status')}
        />
      </div>

      <KanbanSubtasks
        checklist={item.checklist ?? []}
        onChange={(checklist) => onUpdateItem({ ...item, checklist })}
      />

      <KanbanAssignees
        assignees={item.assignees}
        onChange={(assignees) => onUpdateItem({ ...item, assignees })}
      />

      {/* Card Footer: Date & Stage Movement */}
      <div className="pt-3 mt-3 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 t-num text-[13px] text-[var(--muted)]">
          {item.dueDate ? (
            <>
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{item.dueDate}</span>
            </>
          ) : (
            <span>{item.createdAt}</span>
          )}
        </span>

        <div className="flex items-center gap-1.5 ml-auto">
          {status !== 'todo' && (
            <button
              type="button"
              onClick={() => {
                const prevStatus: KanbanStatus = status === 'done' ? 'in_progress' : 'todo';
                onUpdateStatus(item.id, prevStatus);
              }}
              className="t-btn t-btn-ghost t-btn-icon"
              aria-label={status === 'done' ? 'Mover a En progreso' : 'Mover a Por hacer'}
              title={status === 'done' ? 'Mover a En progreso' : 'Mover a Por hacer'}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}

          {status !== 'done' ? (
            <button
              type="button"
              onClick={() => {
                const nextStatus: KanbanStatus = status === 'todo' ? 'in_progress' : 'done';
                if (nextStatus === 'done') {
                  triggerConfetti();
                }
                onUpdateStatus(item.id, nextStatus);
              }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-[var(--r-btn)] text-xs sm:text-[13px] font-medium bg-[color-mix(in_oklab,var(--action)_14%,transparent)] text-[var(--action)] border border-[color-mix(in_oklab,var(--action)_28%,transparent)] hover:bg-[color-mix(in_oklab,var(--action)_22%,transparent)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--action)]"
            >
              <span>{status === 'todo' ? 'Empezar' : 'Terminar'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 min-h-[44px] px-2.5 text-xs sm:text-[13px] font-medium text-[var(--ok)]">
              <CheckCircle2 className="w-4 h-4" />
              <span>Listo</span>
            </span>
          )}
        </div>
      </div>
    </article>
  );
};
