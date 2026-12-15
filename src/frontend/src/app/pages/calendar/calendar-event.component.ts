/**
 * calendar-event.component.ts — one calendar card.
 *
 * Purpose: renders title/time plus category and status pills from visual tokens.
 * Compact mode (month/week cells) shows a hover detail; `accessibleLabel` carries
 * the spoken category + state + title for screen readers.
 */

import {CommonModule} from '@angular/common';
import {Component, Input} from '@angular/core';
import {CalendarItem} from '../../core/models/calendar-item';
import {CalendarCategoryToken, CalendarStateToken} from './calendar-visual-tokens';

@Component({
  selector: 'app-calendar-event',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './calendar-event.component.html',
  styleUrl: './calendar-event.component.css'
})
export class CalendarEventComponent {
  @Input({required: true}) item!: CalendarItem;
  @Input({required: true}) category!: CalendarCategoryToken;
  @Input({required: true}) state!: CalendarStateToken;
  @Input() accessibleLabel = '';
  @Input() startFormat = 'h:mm a';
  @Input() compact = false;
}
