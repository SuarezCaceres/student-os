import type { CalendarBlock, DayOfWeek, GymSessionDurationMinutes } from '../types';
import type { GoogleCalendarEvent } from '../services/googleCalendar';
import { timeStringToMinutes, type BusyInterval, type FreeTwoHourSlot } from './calendarSlotFinder';
import type { RescheduleOption } from './gymAttendance';
import { stripMatchingGymSources } from './gymScheduleFilter';
import { normalizeGymDurationMinutes } from './gymSchedulePlanner';

interface MoveAgenda {
  calendarBlocks: CalendarBlock[];
  externalBusyByDate?: Record<string, BusyInterval[]>;
  googleEvents?: GoogleCalendarEvent[];
}

/**
 * Horas que se ofrecen al mover una sesión (spec 027). La primera es la que recibiría sin elegir ninguna; detrás, los
 * huecos libres del buscador de cada pantalla. Las sesiones de gym de la semana no ocupan: son las que se recolocan.
 */
export function getMoveSlots(params: {
  option: RescheduleOption | undefined;
  agenda: MoveAgenda;
  weekDates: Record<DayOfWeek, string>;
  /** Duración elegida en la pantalla, si se eligió. */
  chosenMinutes: GymSessionDurationMinutes | null;
  defaultMinutes: GymSessionDurationMinutes;
  findSlots: (durationMinutes: GymSessionDurationMinutes, agenda: MoveAgenda) => FreeTwoHourSlot[];
}): { durationMinutes: GymSessionDurationMinutes; slots: FreeTwoHourSlot[] } {
  const { option, agenda, weekDates, chosenMinutes, defaultMinutes, findSlots } = params;
  const own = option?.slot;
  if (!option || !own) {
    const durationMinutes = chosenMinutes ?? defaultMinutes;
    return { durationMinutes, slots: option ? findSlots(durationMinutes, agenda) : [] };
  }

  const start = timeStringToMinutes(own.startTime);
  const ownMinutes = timeStringToMinutes(own.endTime) - start;
  const durationMinutes = chosenMinutes ?? normalizeGymDurationMinutes(ownMinutes);
  const { filteredGoogleEvents, filteredBusyByDate } = stripMatchingGymSources({
    gymBlocks: agenda.calendarBlocks.filter((block) => block.category === 'gym'),
    googleEvents: agenda.googleEvents,
    externalBusyByDate: agenda.externalBusyByDate,
    weekDates,
    includeOrphanGoogleGymEvents: true,
  });
  const free = findSlots(durationMinutes, {
    calendarBlocks: agenda.calendarBlocks.filter((block) => block.category !== 'gym'),
    externalBusyByDate: filteredBusyByDate,
    googleEvents: filteredGoogleEvents,
  });
  const isFull = option.clashDays?.includes(option.targetDay);
  if (isFull || (chosenMinutes !== null && chosenMinutes !== ownMinutes)) return { durationMinutes, slots: free };

  const isOwn = (slot: FreeTwoHourSlot): boolean => slot.startTime === own.startTime && slot.endTime === own.endTime;
  const proposed: FreeTwoHourSlot = free.find(isOwn) ?? {
    id: `propuesta-${option.targetDate}-${own.startTime}`,
    day: option.targetDay,
    dateIso: option.targetDate,
    ...own,
    durationMinutes: ownMinutes,
    periodLabel: start < 12 * 60 ? 'Mañana' : start < 18 * 60 ? 'Tarde' : 'Noche',
    sourceBadge: 'Hora de siempre',
    description: 'La habitual de ese día o la que ya tenía la sesión.',
    score: 0,
  };
  return { durationMinutes, slots: [proposed, ...free.filter((slot) => !isOwn(slot))] };
}
