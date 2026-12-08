import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AppointmentsAdminComponent } from './appointments-admin.component';

describe('AppointmentsAdminComponent', () => {
  let component: AppointmentsAdminComponent;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AppointmentsAdminComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    component = TestBed.createComponent(AppointmentsAdminComponent).componentInstance;
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads appointments and accounts, then filters appointments', () => {
    component.ngOnInit();
    http.expectOne('/api/admin/appointments').flush([
      {
        id: '1', title: 'Physical', category: 'Medical',
        startDateTime: '2026-10-30T10:00:00Z', endDateTime: '2026-10-30T11:00:00Z',
        providerId: 'p1', providerName: 'Priya Nair', userId: 'u1',
        location: 'Clinic', notes: null, status: 'Booked'
      },
      {
        id: '2', title: 'Yoga', category: 'Fitness',
        startDateTime: '2026-10-30T12:00:00Z', endDateTime: '2026-10-30T13:00:00Z',
        providerId: 'p2', providerName: 'Elena Rossi', userId: null,
        location: 'Studio', notes: null, status: 'Available'
      },
      {
        id: '3', title: 'Massage', category: 'Beauty',
        startDateTime: '2026-10-30T14:00:00Z', endDateTime: '2026-10-30T15:00:00Z',
        providerId: 'p3', providerName: 'Ali Khan', userId: 'u2',
        location: 'Spa', notes: null, status: 'Canceled'
      }
    ]);
    http.expectOne('/api/admin/accounts?includeInactive=true').flush([
      {
        id: 'u1', firstName: 'Alex', lastName: 'Client', username: 'alex',
        isClient: true, isServiceProvider: false, isAdmin: false
      },
      {
        id: 'u2', firstName: 'Sam', lastName: 'Beam', username: 'sam',
        isClient: true, isServiceProvider: false, isAdmin: false
      }
    ]);

    expect(component.loading).toBeFalse();
    expect(component.filteredAppointments.length).toBe(3);
    component.searchForm.patchValue({ search: 'Nair' });
    expect(component.filteredAppointments.map(appointment => appointment.id)).toEqual(['1']);
    component.searchForm.patchValue({ search: '', appointmentType: 'Beauty' });
    expect(component.filteredAppointments.map(appointment => appointment.id)).toEqual(['3']);
    // Filter by status
    component.searchForm.patchValue({ appointmentType: 'Booked' });
    expect(component.filteredAppointments.map(appointment => appointment.id)).toEqual(['1']);
    component.searchForm.patchValue({ appointmentType: 'Available' });
    expect(component.filteredAppointments.map(appointment => appointment.id)).toEqual(['2']);
    component.searchForm.patchValue({ appointmentType: 'Canceled' });
    expect(component.filteredAppointments.map(appointment => appointment.id)).toEqual(['3']);
    component.searchForm.patchValue({ appointmentType: 'all' });
    expect(component.filteredAppointments.map(appointment => appointment.id)).toEqual(['1', '2', '3']);
  });

  it('filters by provider when searchBy is provider', () => {
    component.ngOnInit();
    http.expectOne('/api/admin/appointments').flush([
      {
        id: '1', title: 'Physical', category: 'Medical',
        startDateTime: '2026-10-30T10:00:00Z', endDateTime: '2026-10-30T11:00:00Z',
        providerId: 'p1', providerName: 'Priya Nair', userId: 'u1',
        location: 'Clinic', notes: null, status: 'Booked'
      },
      {
        id: '2', title: 'Yoga', category: 'Fitness',
        startDateTime: '2026-10-30T12:00:00Z', endDateTime: '2026-10-30T13:00:00Z',
        providerId: 'p2', providerName: 'Elena Rossi', userId: null,
        location: 'Studio', notes: null, status: 'Available'
      }
    ]);
    http.expectOne('/api/admin/accounts?includeInactive=true').flush([
      { id: 'u1', firstName: 'Alex', lastName: 'Client', username: 'alex', isClient: true, isServiceProvider: false, isAdmin: false }
    ]);

    component.searchForm.patchValue({ search: 'Nair', searchBy: 'provider' });
    expect(component.filteredAppointments.map(appointment => appointment.id)).toEqual(['1']);
  });

  it('filters by appointment title when searchBy is appointment', () => {
    component.ngOnInit();
    http.expectOne('/api/admin/appointments').flush([
      { id: '1', title: 'Physical', category: 'Medical', startDateTime: '2026-10-30T10:00:00Z', endDateTime: '2026-10-30T11:00:00Z', providerId: 'p1', providerName: 'Priya Nair', userId: 'u1', location: 'Clinic', notes: null, status: 'Booked' },
      { id: '2', title: 'Yoga', category: 'Fitness', startDateTime: '2026-10-30T12:00:00Z', endDateTime: '2026-10-30T13:00:00Z', providerId: 'p2', providerName: 'Elena Rossi', userId: null, location: 'Studio', notes: null, status: 'Available' }
    ]);
    http.expectOne('/api/admin/accounts?includeInactive=true').flush([
      { id: 'u1', firstName: 'Alex', lastName: 'Client', username: 'alex', isClient: true, isServiceProvider: false, isAdmin: false }
    ]);

    component.searchForm.patchValue({ search: 'Yoga', searchBy: 'appointment' });
    expect(component.filteredAppointments.map(appointment => appointment.id)).toEqual(['2']);
  });

  it('filters by client name when searchBy is client', () => {
    component.ngOnInit();
    http.expectOne('/api/admin/appointments').flush([
      { id: '1', title: 'Physical', category: 'Medical', startDateTime: '2026-10-30T10:00:00Z', endDateTime: '2026-10-30T11:00:00Z', providerId: 'p1', providerName: 'Elena Rossi', userId: 'u1', location: 'Clinic', notes: null, status: 'Booked' },
      { id: '2', title: 'Yoga', category: 'Fitness', startDateTime: '2026-10-30T12:00:00Z', endDateTime: '2026-10-30T13:00:00Z', providerId: 'p2', providerName: 'Alex Client', userId: null, location: 'Studio', notes: null, status: 'Available' }
    ]);
    http.expectOne('/api/admin/accounts?includeInactive=true').flush([
      { id: 'u1', firstName: 'Alex', lastName: 'Client', username: 'alex', isClient: true, isServiceProvider: false, isAdmin: false }
    ]);

    // Only appointment 1 has client 'Alex Client'; appointment 2's 'Alex Client' is the provider.
    component.searchForm.patchValue({ search: 'Alex Client', searchBy: 'client' });
    expect(component.filteredAppointments.map(appointment => appointment.id)).toEqual(['1']);

    component.searchForm.patchValue({ search: 'Alex Client', searchBy: 'provider' });
    expect(component.filteredAppointments.map(appointment => appointment.id)).toEqual(['2']);
  });

  it('search by any matches across fields', () => {
    component.ngOnInit();
    http.expectOne('/api/admin/appointments').flush([
      { id: '1', title: 'Physical', category: 'Medical', startDateTime: '2026-10-30T10:00:00Z', endDateTime: '2026-10-30T11:00:00Z', providerId: 'p1', providerName: 'Priya Nair', userId: 'u1', location: 'Clinic', notes: null, status: 'Booked' },
      { id: '2', title: 'Yoga', category: 'Fitness', startDateTime: '2026-10-30T12:00:00Z', endDateTime: '2026-10-30T13:00:00Z', providerId: 'p2', providerName: 'Elena Rossi', userId: null, location: 'Studio', notes: null, status: 'Available' }
    ]);
    http.expectOne('/api/admin/accounts?includeInactive=true').flush([
      { id: 'u1', firstName: 'Alex', lastName: 'Client', username: 'alex', isClient: true, isServiceProvider: false, isAdmin: false }
    ]);

    component.searchForm.patchValue({ search: 'Nair', searchBy: 'any' });
    expect(component.filteredAppointments.map(appointment => appointment.id)).toEqual(['1']);
  });
});
