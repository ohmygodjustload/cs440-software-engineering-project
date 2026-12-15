import { AppointmentCategory } from './appointment';

/**
 * service-options.ts — example service names per category.
 *
 * Purpose: option list for the create-slot form's title field. Replace these
 * names with your team's actual services. The API saves the selected name as
 * the appointment title.
 */

/** Example service names per appointment category. */
export const SERVICE_OPTIONS: Record<AppointmentCategory, readonly string[]> = {
  Medical: ['Physical', 'Dental checkup', 'Eye exam'],
  Beauty: ['Haircut', 'Manicure', 'Facial'],
  Fitness: ['Private yoga session', 'Personal training', 'Pilates']
};
