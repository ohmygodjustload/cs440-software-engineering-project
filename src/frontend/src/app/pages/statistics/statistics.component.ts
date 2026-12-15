/**
 * statistics.component.ts — role-scoped appointment charts at `/statistics`.
 *
 * Purpose: loads history via StatisticsService (`?role=client|provider`), including
 * canceled rows. Enhanced accounts follow the header role switcher instead of a
 * page-local View control; buckets group by local start time.
 */

import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, DoCheck, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';

import { Appointment } from '../../core/models/appointment';
import { isEnhancedUser } from '../../core/routing/home-route';
import { readEnhancedRole } from '../../core/routing/enhanced-role';
import { AuthService } from '../../core/services/auth.service';
import { StatisticsRole, StatisticsService } from '../../core/services/statistics.service';

interface ChartCount {
  label: string;
  count: number;
}

@Component({
  selector: 'app-statistics',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './statistics.component.html',
  styleUrl: './statistics.component.css'
})
export class StatisticsComponent implements OnInit, DoCheck {
  private readonly service = inject(StatisticsService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  roles: StatisticsRole[] = [];
  role: StatisticsRole = 'client';
  appointments: Appointment[] = [];
  rangeDays = 90;
  loading = false;
  error = '';
  now = new Date();

  get rangeAppointments(): Appointment[] {
    const start = new Date(this.now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - (this.rangeDays - 1));

    return this.appointments.filter((item) => {
      const time = Date.parse(item.startDateTime);
      return time >= start.getTime() && time <= this.now.getTime();
    });
  }

  // Completed totals are derived from booked appointments whose end times have passed.
  get completed(): Appointment[] {
    return this.rangeAppointments.filter(item =>
      (
        item.status === 'Booked' &&
        Date.parse(item.endDateTime) <= this.now.getTime()
      )
    );
  }

  // Count canceled bookings separately from the charts.
  // Exclude unbooked slots because they have no client.
  get cancelledCount(): number {
    const start = new Date(this.now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - (this.rangeDays - 1));

    return this.appointments.filter(item => {
      if (item.status !== 'Canceled' || !item.userId) return false;

      // Older records may lack a cancellation timestamp; use the scheduled date as fallback.
      const canceledTime = Date.parse(
        item.canceledAt || item.startDateTime
      );

      return canceledTime >= start.getTime() &&
        canceledTime <= this.now.getTime();
    }).length;
  }

  // Charts summarize past booked appointments; canceled records are excluded.
  get chartAppointments(): Appointment[] {
    return this.rangeAppointments.filter(item =>
      item.status === 'Booked'
    );
  }

  get categories(): ChartCount[] {
    return ['Medical', 'Beauty', 'Fitness'].map((category) => ({
      label: category,
      count: this.chartAppointments.filter((item) => item.category === category).length
    }));
  }

  get weekdays(): ChartCount[] {
    const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    return labels.map((label, index) => ({
      label,
      count: this.chartAppointments.filter((item) =>
        (new Date(item.startDateTime).getDay() + 6) % 7 === index).length
    }));
  }

  get times(): ChartCount[] {
    return ['Morning', 'Afternoon', 'Evening'].map((label, index) => ({
      label,
      count: this.chartAppointments.filter((item) => {
        const hour = new Date(item.startDateTime).getHours();
        const bucket = hour < 12 ? 0 : hour < 18 ? 1 : 2;
        return bucket === index;
      }).length
    }));
  }

  percentage(count: number, rows: ChartCount[]): number {
    const maximum = Math.max(0, ...rows.map((row) => row.count));
    return maximum === 0 ? 0 : count / maximum * 100;
  }

  ngOnInit(): void {
    this.roles = this.service.availableRoles();
    this.role = this.resolveRole();
    this.load();
  }

  ngDoCheck(): void {
    if (this.loading || this.roles.length < 2) return;
    const next = this.resolveRole();
    if (next === this.role) return;
    this.role = next;
    this.load();
  }

  /** Enhanced accounts follow the header role switcher instead of a page-local View control. */
  private resolveRole(): StatisticsRole {
    const user = this.auth.getCurrentUser();
    if (user && isEnhancedUser(user)) {
      const active = readEnhancedRole(user);
      if (this.roles.includes(active)) return active;
    }
    return this.roles[0] ?? 'client';
  }

  load(): void {
    if (this.loading) return;
    this.loading = true;
    this.appointments = [];
    this.error = '';
    this.now = new Date();

    this.service.loadAppointments(this.role)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.appointments = items;
          this.loading = false;
        },
        error: (error: unknown) => {
          this.error = error instanceof Error && !(error instanceof HttpErrorResponse)
            ? error.message
            : 'Statistics could not be loaded. Please check the API and try again.';
          this.loading = false;
        }
      });
  }
}
