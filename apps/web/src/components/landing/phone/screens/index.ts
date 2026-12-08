import type React from 'react';
import type { DayMomentId } from '../dayScript';
import { CalendarScreen } from './CalendarScreen';
import { ChoreScreen } from './ChoreScreen';
import { DeliveryScreen } from './DeliveryScreen';
import { GymScreen } from './GymScreen';
import { KanbanScreen } from './KanbanScreen';
import type { ScreenProps } from './screenTypes';

/** Pantalla dibujada de cada momento del día. La reutilizan el Hero y «Para qué sirve». */
export const SCREENS: Record<DayMomentId, React.FC<ScreenProps>> = {
  entrega: DeliveryScreen,
  kanban: KanbanScreen,
  quehacer: ChoreScreen,
  gym: GymScreen,
  horario: CalendarScreen,
};

export type { ScreenProps };
