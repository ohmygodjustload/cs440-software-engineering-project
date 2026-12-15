import { AppointmentCategory } from './appointment';

/**
 * provider-categories.ts — maps providers to appointment categories.
 *
 * Purpose: derives a provider's service categories from either an explicit
 * provider-id override map or their specialty text. Used by the calendar and
 * slot-browse pages to show only relevant providers.
 */

/**
 * Explicit provider-id -> category overrides. Populate with real provider ids
 * when specialty text does not identify a category. A provider can belong to
 * multiple categories.
 */
export const PROVIDER_CATEGORIES_BY_ID: Record<string, readonly AppointmentCategory[]> = {
  // 'actual-provider-id': ['Beauty', 'Fitness']
};

/**
 * Explicit mappings for the existing demo seeds. Add confirmed specialties here.
 * Keys are lowercased specialty strings.
 */
const SPECIALTY_CATEGORIES: Record<string, readonly AppointmentCategory[]> = {
  general: ['Medical'],
  medical: ['Medical'],
  beauty: ['Beauty'],
  fitness: ['Fitness']
};

/**
 * Returns the appointment categories for a provider. Falls back to an empty
 * list when neither the provider id nor the specialty is recognised.
 */
export function providerCategories(provider: {
  id: string;
  specialty?: string | null;
}): readonly AppointmentCategory[] {
  return PROVIDER_CATEGORIES_BY_ID[provider.id] ??
    SPECIALTY_CATEGORIES[provider.specialty?.trim().toLowerCase() ?? ''] ?? [];
}
