/**
 * home.component.ts — client home dashboard at `/home`.
 *
 * Purpose: greets the signed-in client and lists upcoming bookings from HomeService.
 * Enhanced accounts reach this page when their active lens is client.
 */

import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { Appointment } from '../../core/models/appointment';
import { HomeService } from '../../core/services/home.service';
import { AuthService } from '../../core/services/auth.service';
import { LoadingComponent } from '../../core/components/loading/loading.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [DatePipe, RouterLink, LoadingComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent implements OnInit {
  private readonly service = inject(HomeService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  now = new Date();
  loading = false;
  error = '';
  appointments: Appointment[] = [];
  selectedAppointment: Appointment | null = null;

  get greeting(): string {
    const hour = this.now.getHours();

    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }

  get firstName(): string {
    return this.auth.getCurrentUser()?.firstName?.trim() || '';
  }

  get todayCount(): number {
    const start = new Date(this.now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    return this.countScheduled(start, end);
  }

  get weekCount(): number {
    const start = new Date(this.now);
    start.setHours(0, 0, 0, 0);
    // The dashboard week runs Monday through Sunday in local time.
    start.setDate(start.getDate() - (start.getDay() + 6) % 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);

    return this.countScheduled(start, end);
  }

  get nextAppointment(): Appointment | null {
    return this.appointments
      .filter((item) => item.status === 'Booked' &&
        new Date(item.endDateTime).getTime() > this.now.getTime())
      .sort((a, b) => this.startTime(a) - this.startTime(b))[0] ?? null;
  }

  get recentAppointments(): Appointment[] {
    return this.appointments
      .filter((item) => this.startTime(item) <= this.now.getTime())
      .sort((a, b) => this.startTime(b) - this.startTime(a))
      .slice(0, 3);
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    if (this.loading) return;

    this.now = new Date();
    this.loading = true;
    this.error = '';
    this.selectedAppointment = null;

    this.service.loadAppointments()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.appointments = items;
          this.loading = false;
        },
        error: () => {
          this.error = 'Your appointments could not be loaded. Please try again.';
          this.loading = false;
        }
      });
  }

  private startTime(item: Appointment): number {
    return new Date(item.startDateTime).getTime();
  }

  private countScheduled(start: Date, end: Date): number {
    return this.appointments.filter((item) => {
      const time = this.startTime(item);

      return item.status === 'Booked' &&
        time >= start.getTime() && time < end.getTime();
    }).length;
  }
  displayStatus(item: Appointment): string {
    return item.status === 'Booked' &&
      Date.parse(item.endDateTime) <= this.now.getTime()
        ? 'Completed'
        : item.status;
  }
}