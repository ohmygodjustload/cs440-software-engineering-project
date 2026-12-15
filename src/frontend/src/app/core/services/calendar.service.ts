/**
 * calendar.service.ts — reads lightweight calendar items from the backend.
 *
 * Purpose: the single place that knows the `GET /api/calendar` URL. The
 * calendar page uses this to fetch a trimmed-down appointment feed
 * (`CalendarItem`) so the calendar view stays fast.
 *
 * Notes:
 * - `from`/`to` are sent as ISO-8601 UTC strings; the range is half-open
 *   [from, to) on the backend.
 * - Results are trimmed CalendarItem records, not full Appointment objects.
 */

import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { CalendarItem } from '../models/calendar-item';

@Injectable({ providedIn: 'root' })
export class CalendarService {
  private readonly http = inject(HttpClient);

  /**
   * Returns calendar items whose [start, end) overlaps the [from, to) range.
   * Defaults to the current month when called without arguments.
   */
  getItems(from: Date, to: Date) {
    const params = new HttpParams().set('from', from.toISOString()).set('to', to.toISOString());
    return this.http.get<CalendarItem[]>('/api/calendar', { params });
  }
}
