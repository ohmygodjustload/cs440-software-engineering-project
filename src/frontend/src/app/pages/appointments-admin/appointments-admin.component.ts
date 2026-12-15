/**
 * appointments-admin.component.ts — admin appointment search at `/appointments-admin`.
 *
 * Purpose: lists all appointments (including soft-deleted as Canceled) from
 * `/api/admin/appointments`. `searchBy` scopes the query so shared names do not
 * clash across client, provider, and title fields.
 */

import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Appointment, AppointmentCategory, AppointmentStatus } from '../../core/models/appointment';
import { User } from '../../core/models/user';
import { LoadingComponent } from '../../core/components/loading/loading.component';

/** Scope a search to a single appointment field so shared names don't clash. */
type SearchBy = 'any' | 'client' | 'provider' | 'appointment';

@Component({
  selector: 'app-appointments-admin',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule, LoadingComponent],
  templateUrl: './appointments-admin.component.html',
  styleUrls: ['./appointments-admin.component.css']
})
export class AppointmentsAdminComponent implements OnInit {
  private readonly http = inject(HttpClient);
  appointments: Appointment[] = [];
  accounts: User[] = [];
  filteredAppointments: Appointment[] = [];
  loading = false;
  error: string | null = null;
  readonly expandedAppointments = new Set<string>();
  readonly categories: readonly AppointmentCategory[] = ['Medical', 'Beauty', 'Fitness'];
  /** Statuses that the admin can filter the appointment list by. */
  readonly statuses: readonly AppointmentStatus[] = ['Booked', 'Available', 'Canceled'];
  /** Scope a search to a specific appointment field so shared names don't clash. */
  readonly searchByOptions: readonly { value: SearchBy; label: string }[] = [
    { value: 'any', label: 'All Users/Appointments' },
    { value: 'client', label: 'Client' },
    { value: 'provider', label: 'Provider' },
    { value: 'appointment', label: 'Appointment' }
  ];
  readonly searchForm = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    searchBy: new FormControl('any', { nonNullable: true }),
    appointmentType: new FormControl('all', { nonNullable: true }),
    startDate: new FormControl('', { nonNullable: true })
  });

  // include inactive clients so historial appointments still display their names
  ngOnInit(): void {
    this.loadAppointments();
    this.http.get<User[]>('/api/admin/accounts?includeInactive=true').subscribe({
      next: (accounts) => {
        this.accounts = accounts ?? [];
        this.filterAppointments();
      }
    });
    this.searchForm.valueChanges.subscribe(() => this.filterAppointments());
    this.searchForm.controls.startDate.valueChanges.subscribe(() => this.loadAppointments());
  }

  loadAppointments(): void {
    this.loading = true;
    this.error = null;
    let params = new HttpParams();
    const date = this.searchForm.controls.startDate.value;
    if (date) params = params.set('date', `${date}T00:00:00Z`);
    const search = this.searchForm.controls.search.value;
    if (search) params = params.set('search', search);
    const searchBy = this.searchForm.controls.searchBy.value;
    if (searchBy && searchBy !== 'any') params = params.set('searchBy', searchBy);
    this.http.get<Appointment[]>('/api/admin/appointments', { params }).subscribe({
      next: (appointments) => {
        this.appointments = appointments ?? [];
        this.filterAppointments();
        this.loading = false;
      },
      error: () => {
        this.error = 'Failed to load appointments.';
        this.loading = false;
      }
    });
  }

  filterAppointments(): void {
    const search = this.searchForm.controls.search.value.trim().toLowerCase();
    const searchBy = this.searchForm.controls.searchBy.value;
    const category = this.searchForm.controls.appointmentType.value;
    this.filteredAppointments = this.appointments.filter((appointment) => {
      const client = this.clientName(appointment);
      const text = `${appointment.title} ${appointment.providerName ?? ''} ${appointment.location ?? ''} ${client}`.toLowerCase();
      const selectedDate = this.searchForm.controls.startDate.value;
      const appointmentDate = appointment.startDateTime.slice(0, 10);
      const categoryMatch =
        // `&&` binds tighter than `||`, so this reads as:
        // (category === 'all') OR (exact status match for each of Booked/Available/Canceled) OR (category field match)
        category === 'all' ||
        category === 'Booked' && appointment.status === 'Booked' ||
        category === 'Available' && appointment.status === 'Available' ||
        category === 'Canceled' && appointment.status === 'Canceled' ||
        appointment.category === category;
      let searchMatch = true;
      if (search) {
        switch (searchBy) {
          case 'client':
            searchMatch = client.toLowerCase().includes(search);
            break;
          case 'provider':
            searchMatch = (appointment.providerName ?? '').toLowerCase().includes(search);
            break;
          case 'appointment':
            searchMatch = appointment.title.toLowerCase().includes(search);
            break;
          case 'any':
          default:
            searchMatch = text.includes(search);
            break;
        }
      }
      return searchMatch && categoryMatch &&
        (!selectedDate || appointmentDate === selectedDate);
    });
  }

  toggleAppointment(id: string): void {
    if (this.expandedAppointments.has(id)) {
      this.expandedAppointments.delete(id);
    } else {
      this.expandedAppointments.add(id);
    }
  }

  clearDateFilter(): void {
    this.searchForm.controls.startDate.setValue('', { emitEvent: false });
    this.filterAppointments();
    this.loadAppointments();
  }

  isExpanded(id: string): boolean {
    return this.expandedAppointments.has(id);
  }

  //display the client's name when available, but never ID as fallback text
  clientName(appointment: Appointment): string {
    if (!appointment.userId) return 'No client assigned';
    const client = this.accounts.find((account) => account.id === appointment.userId);
    return client ? `${client.firstName} ${client.lastName}` : 'Client unavailable';  }

  formatDateTime(value: string): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? 'Time unavailable'
      : new Intl.DateTimeFormat('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit'
        }).format(date);
  }
}
