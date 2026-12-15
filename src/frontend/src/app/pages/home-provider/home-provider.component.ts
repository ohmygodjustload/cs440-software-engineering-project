/**
 * home-provider.component.ts — provider home at `/home-provider`.
 *
 * Purpose: upcoming bookings and open slots via ProviderHomeService / SlotsService.
 * Editing or deleting a booked slot requires the same confirm flow as create-slots
 * (HTTP 409 until the provider confirms client impact). Enhanced accounts reach
 * this page when the header role switcher is on provider.
 */

import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, OnInit, ViewChild, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { Appointment } from '../../core/models/appointment';
import { BookedSlotConflict } from '../../core/models/slot';
import { ProviderHomeService } from '../../core/services/home-provider.service';
import { SlotsService } from '../../core/services/slots.service';
import { LoadingComponent } from '../../core/components/loading/loading.component';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-provider-home',
  standalone: true,
  imports: [DatePipe, NgTemplateOutlet, FormsModule, RouterLink, LoadingComponent],
  templateUrl: './home-provider.component.html',
  styleUrl: './home-provider.component.css'
})
export class ProviderHomeComponent implements OnInit {
  private readonly service = inject(ProviderHomeService);
  private readonly slots = inject(SlotsService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;

  @ViewChild('confirmDialog') private confirmDialog?: ElementRef<HTMLDialogElement>;

  appointments: Appointment[] = [];
  selectedKey = '';
  showAvailability = false;
  loading = false;
  saving = false;
  error = '';
  actionError = '';
  now = new Date();

  editingId = '';
  readonly startTimes = Array.from({ length: 17 }, (_, i) => {
    const hour = String(9 + Math.floor(i / 2)).padStart(2, '0');
    return hour + (i % 2 === 0 ? ':00' : ':30');
  });
  editStartLocal = '';
  originalEditStartLocal = '';
  pendingAction: { kind: 'update' | 'delete'; appointment: Appointment; startTime?: string } | null = null;
  pendingConflict: BookedSlotConflict | null = null;

  get greeting(): string {
    const hour = this.now.getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }

  get firstName(): string {
    return this.auth.getCurrentUser()?.firstName?.trim() || '';
  }

  get openSlots(): Appointment[] {
    const now = Date.now();
    return this.appointments
      .filter(item => item.status === 'Available' && !item.userId &&
        Date.parse(item.startDateTime) > now)
      .sort((a, b) => Date.parse(a.startDateTime) - Date.parse(b.startDateTime));
  }

  private isBooked(item: Appointment): boolean {
    return ['Scheduled', 'Booked'].includes(item.status);
  }

  get upcomingBooked(): Appointment[] {
    const now = Date.now();
    return this.appointments
      .filter(item => this.isBooked(item) && Date.parse(item.endDateTime) > now)
      .sort((a, b) => Date.parse(a.startDateTime) - Date.parse(b.startDateTime));
  }

  get todayCount(): number {
    return this.appointments.filter(item => this.isBooked(item) &&
      new Date(item.startDateTime).toDateString() === this.now.toDateString()).length;
  }

  get weekCount(): number {
    const start = new Date(this.now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - (start.getDay() + 6) % 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return this.appointments.filter(item => {
      const time = new Date(item.startDateTime).getTime();
      return this.isBooked(item) && time >= start.getTime() && time < end.getTime();
    }).length;
  }

  get nextAppointment(): Appointment | null {
    return this.upcomingBooked[0] ?? null;
  }

  get recentAppointments(): Appointment[] {
    return this.appointments.filter(item => ['Scheduled', 'Booked', 'Canceled', 'Cancelled'].includes(item.status) &&
      Date.parse(item.startDateTime) < this.now.getTime())
      .sort((a, b) => Date.parse(b.startDateTime) - Date.parse(a.startDateTime)).slice(0, 3);
  }

  ngOnInit(): void {
    this.load();
  }

  toggleDetails(key: string): void {
    this.selectedKey = this.selectedKey === key ? '' : key;
  }

  detailsOpen(key: string): boolean {
    return this.selectedKey === key;
  }

  load(): void {
    this.request?.unsubscribe();
    this.appointments = [];
    this.selectedKey = '';
    this.error = '';
    this.actionError = '';
    this.editingId = '';
    this.now = new Date();
    this.loading = true;
    this.request = this.service.bookings()
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: items => {
          this.appointments = items;
          this.loading = false;
        },
        error: () => {
          this.loading = false;
          this.error = 'Appointments could not be loaded. Please try again.';
        }
      });
  }

  startEdit(appointment: Appointment): void {
    this.editingId = appointment.id;
    this.editStartLocal = this.toLocalInput(appointment.startDateTime);
    this.originalEditStartLocal = this.editStartLocal;
    this.actionError = '';
  }

  cancelEdit(): void {
    this.editingId = '';
    this.editStartLocal = '';
  }

  saveEdit(appointment: Appointment): void {
    if (this.saving || !this.editStartLocal) return;

    // No changes were made; exit edit mode without modifying the slot.
    if (this.editStartLocal === this.originalEditStartLocal) {
      this.cancelEdit();
      return;
    }

    const start = new Date(this.editStartLocal);
    if (!this.startTimes.includes(this.editStartLocal.slice(11)) ||
        !Number.isFinite(start.getTime())) {
      this.actionError = 'Choose a valid date and a time on the hour or half hour.';
      return;
    }
    const startTime = start.toISOString();

    // Prevent saving to a time that is already in the past.
    if (new Date(startTime).getTime() <= Date.now()) {
      this.actionError = 'Choose a future appointment time.';
      return;
    }

    this.saving = true;
    this.actionError = '';
    this.slots.update(appointment.id, { startTime, confirm: appointment.status === 'Booked' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving = false;
          this.editingId = '';
          this.closeConfirmDialog();
          this.load();
        },
        error: (err: HttpErrorResponse) => this.handleSlotError(err)
      });
  }

  deleteSlot(appointment: Appointment, confirm = false): void {
    if (this.saving) return;

    // Confirm in the UI before sending any DELETE.
    if (!confirm) {
      this.pendingAction = { kind: 'delete', appointment };
      this.pendingConflict = null;
      this.actionError = '';
      this.confirmDialog?.nativeElement.showModal();
      return;
    }

    this.saving = true;
    this.actionError = '';
    this.slots.delete(appointment, true)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving = false;
          this.closeConfirmDialog();
          this.load();
        },
        error: (err: HttpErrorResponse) => this.handleSlotError(err)
      });
  }

  confirmPending(): void {
    const pending = this.pendingAction;
    if (!pending) return;
    // pendingAction is only ever a delete now; updates can no longer be confirmed/forced.
    this.deleteSlot(pending.appointment, true);
  }

  closeConfirmDialog(): void {
    this.confirmDialog?.nativeElement.close();
    this.pendingAction = null;
    this.pendingConflict = null;
  }

  private handleSlotError(err: HttpErrorResponse): void {
    this.saving = false;
    const body = err.error as BookedSlotConflict | string | null;
    if (err.status === 409 && body && typeof body === 'object' && body.requiresConfirm) {
      // A modification cannot override an existing appointment. Show the conflict as an
      // error message instead of offering a "Continue anyway" override.
      this.actionError =
        typeof body.message === 'string' && body.message.trim()
          ? body.message
          : 'That change conflicts with another appointment.';
      return;
    }
    this.actionError = typeof body === 'string' && body.trim()
      ? body
      : err.status === 409
        ? 'That change conflicts with another appointment.'
        : 'The slot could not be updated. Please try again.';
  }

  private toLocalInput(iso: string): string {
    const date = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  displayStatus(item: Appointment): string {
    return item.status === 'Booked' &&
      Date.parse(item.endDateTime) <= this.now.getTime()
        ? 'Completed'
        : item.status;
  }
}
