import React, { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AlertTriangle, CalendarClock, Check } from 'lucide-react';
import type { DayOfWeek } from '../../../types';
import type { GymScheduleSavePayload } from '../../../hooks/useGymSchedule';
import { formatLongSpanishDate } from '../../../utils/gymPlan';
import { ModalShell } from '../../common/ModalShell';
import { GymScheduleStepContent } from '../GymScheduleStepContent';
import { DayRoutineField } from './DayRoutineField';
import { ScheduleDaysPicker } from './ScheduleDaysPicker';
import { ScheduleScopePicker } from './ScheduleScopePicker';
import { ScheduleSummary } from './ScheduleSummary';
import { useGymScheduleDraft, type GymScheduleDraftInput, type ScheduleError } from './useGymScheduleDraft';

export interface GymScheduleModalProps extends GymScheduleDraftInput {
  isGoogleConnected?: boolean;
  isGoogleSyncing?: boolean;
  onClose: () => void;
  onSave: (payload: GymScheduleSavePayload) => void;
}

/**
 * «Configurar horario» (spec 026): primero hasta cuándo vale, después días, rutina y horas. Se monta al abrirse, así
 * que siempre empieza con el horario que rige en ese momento.
 */
export const GymScheduleModal: React.FC<GymScheduleModalProps> = ({
  isGoogleConnected = false,
  isGoogleSyncing = false,
  onClose,
  onSave,
  ...input
}) => {
  const idPrefix = useId();
  const formId = `${idPrefix}-form`;
  const errorsRef = useRef<HTMLDivElement>(null);
  const [wasSubmitted, setWasSubmitted] = useState(false);
  const draft = useGymScheduleDraft(input);
  const { todayIso, profile, routines, activeOverride } = input;
  const isAlways = draft.scope === 'always';
  const showErrors = wasSubmitted && draft.errors.length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.errors.length > 0) {
      flushSync(() => setWasSubmitted(true));
      errorsRef.current?.focus();
      return;
    }
    onSave(draft.payload);
  };

  const goToField = ({ field }: ScheduleError) => {
    const id = field === 'endDate' || field === 'days' ? `${idPrefix}-${field}` : `${idPrefix}-select-${field}`;
    const element = document.getElementById(id);
    element?.scrollIntoView({ block: 'center' });
    element?.focus();
  };

  // Google solo se carga para la semana actual: más allá, la pantalla lo dice en vez de prometer que no hay cruces.
  const lastKnownDate = input.weekDates.Domingo;
  const reachesBeyondWeek = !draft.endDate || draft.endDate > lastKnownDate;
  const repeats = isAlways || draft.scope === 'month';

  const describeSession = (day: DayOfWeek) =>
    draft.scope === 'week'
      ? `Solo el ${formatLongSpanishDate(draft.planDates[day], todayIso)}`
      : isAlways
        ? `Cada ${day.toLowerCase()}, sin límite`
        : `Cada ${day.toLowerCase()} hasta el ${draft.endDateError ? 'fin del periodo' : formatLongSpanishDate(draft.monthEndDate, todayIso)}`;

  return (
    <ModalShell
      isOpen
      onClose={onClose}
      title="Configurar horario"
      subtitle="Entrena más o descansa más unos días sin perder tu horario habitual."
      icon={<CalendarClock className="w-5 h-5" aria-hidden="true" />}
      maxWidth="4xl"
      footer={
        <div className="w-full flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button type="button" onClick={onClose} className="t-btn t-btn-secondary min-h-[44px]">
            Cancelar
          </button>
          <button type="submit" form={formId} className="t-btn t-btn-primary min-h-[44px]">
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>{draft.submitLabel}</span>
          </button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-6">
        {showErrors && (
          <div
            ref={errorsRef}
            tabIndex={-1}
            role="alert"
            className="rounded-[14px] border border-[var(--danger)] bg-[color-mix(in_oklab,var(--danger)_10%,var(--surface))] p-4 space-y-2 focus:outline-2 focus:outline-[var(--danger)]"
          >
            <p className="flex items-center gap-2 text-[14px] font-semibold text-[var(--ink)]">
              <AlertTriangle className="w-5 h-5 text-[var(--danger)] shrink-0" aria-hidden="true" />
              {draft.errors.length === 1 ? 'Falta corregir una cosa' : `Faltan por corregir ${draft.errors.length} cosas`}
            </p>
            <ul className="space-y-2">
              {draft.errors.map((error) => (
                <li key={error.field}>
                  <button
                    type="button"
                    onClick={() => goToField(error)}
                    className="min-h-[44px] w-full text-left text-[14px] text-[var(--ink)] underline underline-offset-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--action)]"
                  >
                    {error.message}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <ScheduleScopePicker
          idPrefix={idPrefix}
          scope={draft.scope}
          onChangeScope={draft.setScope}
          isWeekAvailable={draft.isWeekAvailable}
          todayIso={todayIso}
          startDate={draft.startDate}
          weekEnd={draft.weekEnd}
          monthEnd={draft.monthEnd}
          endDate={draft.monthEndDate}
          onChangeEndDate={draft.setMonthEndDate}
          endDateError={draft.endDateError}
        />

        <ScheduleDaysPicker
          idPrefix={idPrefix}
          days={draft.days}
          unavailableDays={draft.unavailableDays}
          planDates={draft.planDates}
          isAlways={isAlways}
          onToggleDay={draft.toggleDay}
        />

        {draft.days.length > 0 && (
          <GymScheduleStepContent
            idPrefix={idPrefix}
            validity={{
              badge: repeats ? 'Cada semana' : 'Solo esta semana',
              title: 'Hora y rutina de cada día',
              intro: reachesBeyondWeek
                ? `Los cruces con Google Calendar se comprueban hasta el ${formatLongSpanishDate(lastKnownDate, todayIso)}; más allá, solo con tu horario de la app.`
                : 'Se comprueban los cruces con tu horario de la app y con Google Calendar, si está vinculado.',
              describeSession,
            }}
            renderDayRoutine={(day) => (
              <DayRoutineField
                idPrefix={idPrefix}
                day={day}
                routines={routines}
                trainableDays={draft.trainableDays}
                sourceDay={draft.sourceDayOf(day)}
                suggestedDay={draft.suggestedDayOf(day)}
                isHabitualDay={draft.isHabitualDay(day)}
                isAlways={isAlways}
                onSelectSource={draft.selectSource}
              />
            )}
            selectedDays={draft.days}
            preferredPeriod={draft.preferredPeriod}
            onChangePreferredPeriod={draft.changePreferredPeriod}
            defaultDurationMinutes={draft.defaultDuration}
            onChangeDefaultDurationMinutes={draft.changeDefaultDuration}
            slotDrafts={draft.slotDrafts}
            onSelectSlotStart={draft.selectStart}
            onSelectSlotDuration={draft.selectDuration}
            onRecommendAll={draft.recommendAll}
            calendarBlocks={draft.planning.calendarBlocks}
            externalBusyByDate={draft.planning.externalBusyByDate}
            googleEvents={draft.planning.googleEvents}
            weekDates={draft.planDates}
            isGoogleConnected={isGoogleConnected}
            isGoogleSyncing={isGoogleSyncing}
          />
        )}

        <ScheduleSummary
          scope={draft.scope}
          days={draft.days}
          habitualDays={profile.selectedDays}
          unavailableDays={draft.unavailableDays}
          startDate={draft.startDate}
          endDate={draft.endDateError ? undefined : draft.endDate}
          todayIso={todayIso}
          activeOverride={activeOverride}
        />
      </form>
    </ModalShell>
  );
};
