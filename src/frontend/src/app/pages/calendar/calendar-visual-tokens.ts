import {AppointmentCategory} from '../../core/models/appointment';

export type CalendarVisualState =
  'booked' | 'open_slot' | 'canceled_booking' | 'canceled_slot';

export interface CalendarCategoryToken {
  key: AppointmentCategory;
  label: string;
  className: string;
}

export interface CalendarStateToken {
  key: CalendarVisualState;
  label: string;
  cardLabel: string;
  className: string;
}

export const CALENDAR_CATEGORY_TOKENS: Record<AppointmentCategory, CalendarCategoryToken> = {
  Medical: {key: 'Medical', label: 'Medical', className: 'category-medical'},
  Beauty: {key: 'Beauty', label: 'Beauty', className: 'category-beauty'},
  Fitness: {key: 'Fitness', label: 'Fitness', className: 'category-fitness'}
};

export const CALENDAR_STATE_TOKENS: Record<CalendarVisualState, CalendarStateToken> = {
  booked: {
    key: 'booked',
    label: 'Booked appointment',
    cardLabel: 'Booked',
    className: 'state-booked'
  },
  open_slot: {
    key: 'open_slot',
    label: 'Available slot',
    cardLabel: 'Available Slot',
    className: 'state-open-slot'
  },
  canceled_booking: {
    key: 'canceled_booking',
    label: 'Canceled booking',
    cardLabel: 'Canceled',
    className: 'state-canceled-booking'
  },
  canceled_slot: {
    key: 'canceled_slot',
    label: 'Canceled slot',
    cardLabel: 'Slot Canceled',
    className: 'state-canceled-slot'
  }
};
