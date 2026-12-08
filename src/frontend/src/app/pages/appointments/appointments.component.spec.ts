import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { Appointment } from '../../core/models/appointment';
import { AppointmentsOverviewService } from '../../core/services/appointments-overview.service';
import { AuthService } from '../../core/services/auth.service';
import { ProviderHomeService } from '../../core/services/home-provider.service';
import { AppointmentsComponent } from './appointments.component';
import { SlotsService } from '../../core/services/slots.service';

describe('Appointments overview', () => {
  const booking = (id: string, start: Date, status: Appointment['status'] = 'Booked'): Appointment => ({
    id,
    title: 'Physical',
    category: 'Medical',
    startDateTime: start.toISOString(),
    endDateTime: new Date(start.getTime() + 60 * 60 * 1000).toISOString(),
    providerId: 'p-1',
    userId: 'demo-user',
    status,
    notes: 'initial'
  });

  function createComponent(service: Partial<AppointmentsOverviewService> = {}) {
    TestBed.configureTestingModule({
      imports: [AppointmentsComponent],
      providers: [
        provideRouter([]),

        { provide: AuthService, useValue: { getCurrentUser: () => null } },
        { provide: ProviderHomeService, useValue: { bookings: () => of([]) } },
        { provide: SlotsService, useValue: {} },
        {
          provide: AppointmentsOverviewService,
          useValue: {
            loadAppointments: () => of([]),
            updateNotes: () => of({} as Appointment),
            cancelBooking: () => of({} as Appointment),
            loadCanceledHistory: () => of([]),
            ...service
          }
        }
      ]
    });
    return TestBed.createComponent(AppointmentsComponent);
  }

  it('shows the soonest upcoming booked appointment', () => {
    const fixture = createComponent();
    const component = fixture.componentInstance;
    const future = new Date();
    future.setDate(future.getDate() + 2);
    const later = new Date();
    later.setDate(later.getDate() + 5);
    const past = new Date();
    past.setDate(past.getDate() - 2);
    component.appointments = [
      booking('later', later),
      booking('soonest', future),
      booking('past', past),
      booking('canceled', future, 'Canceled')
    ];

    expect(component.upcomingAppointments.map((item) => item.id)).toEqual(['soonest', 'later']);
    expect(component.nextAppointment?.id).toBe('soonest');
  });

  it('saves notes through the overview service', () => {
    const updated = booking('a1', new Date(Date.now() + 86400000));
    updated.notes = 'bring forms';
    const updateNotes = jasmine.createSpy('updateNotes').and.returnValue(of(updated));
    const loadAppointments = jasmine.createSpy('loadAppointments').and.returnValue(of([updated]));
    const fixture = createComponent({ updateNotes, loadAppointments });
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.startEditNotes(updated);
    component.notesDraft = 'bring forms';
    component.saveNotes(updated);

    expect(updateNotes).toHaveBeenCalledWith('a1', 'bring forms');
  });

  it('cancels a booking after confirm', () => {
    const item = booking('a1', new Date(Date.now() + 86400000));
    const cancelBooking = jasmine.createSpy('cancelBooking').and.returnValue(of({ ...item, status: 'Canceled', userId: 'demo-user' }));
    const loadAppointments = jasmine.createSpy('loadAppointments').and.returnValue(of([]));
    const fixture = createComponent({ cancelBooking, loadAppointments });
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.pendingCancel = item;
    component.confirmCancel();

    expect(cancelBooking).toHaveBeenCalledWith('a1', 'Physical', item.startDateTime);
  });

  it('surfaces a 409 when notes cannot be saved', () => {
    const item = booking('a1', new Date(Date.now() + 86400000));
    const updateNotes = jasmine.createSpy('updateNotes').and.returnValue(throwError(() => ({ status: 409 })));
    const fixture = createComponent({ updateNotes });
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.saveNotes(item);

    expect(component.actionError).toContain('Only Booked future appointments');
  });

  it('hides Edit note and Cancel while a note is being edited', () => {
    const soon = booking('soon', new Date(Date.now() + 86400000));
    const later = booking('later', new Date(Date.now() + 172800000));
    const loadAppointments = jasmine.createSpy('loadAppointments').and.returnValue(of([soon, later]));
    const fixture = createComponent({ loadAppointments });
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.startEditNotes(soon);
    fixture.detectChanges();

    const native: HTMLElement = fixture.nativeElement;
    const upcomingButtons = Array.from(
      native.querySelectorAll('.upcoming-card > .card-actions button')
    ).map((btn) => btn.textContent?.trim());

    expect(upcomingButtons).toContain('Hide details');
    expect(upcomingButtons).not.toContain('Edit note');
    expect(upcomingButtons).not.toContain('Cancel appointment');
    expect(native.querySelector('.upcoming-card textarea')).not.toBeNull();
    expect(
      Array.from(native.querySelectorAll('.upcoming-card .notes-actions button')).map((btn) =>
        btn.textContent?.trim()
      )
    ).toContain('Save note');

    component.startEditNotes(later);
    fixture.detectChanges();

    const laterRow = Array.from(native.querySelectorAll('.booking-row')).find((el) =>
      el.querySelector('textarea')
    ) as HTMLElement;
    const laterLabels = Array.from(laterRow.querySelectorAll('button')).map((btn) =>
      btn.textContent?.trim()
    );
    expect(laterLabels).toContain('Save note');
    expect(laterLabels).not.toContain('Edit note');
    expect(laterRow.querySelector('button.danger')).toBeNull();
  });

  it('scopes enhanced appointments to the active client role', () => {
    localStorage.setItem('baaam.enhanced.activeRole.enhanced-1', 'client');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [AppointmentsComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            getCurrentUser: () => ({
              id: 'enhanced-1',
              firstName: 'Jamie',
              lastName: 'Lee',
              username: 'jamie',
              isClient: true,
              isServiceProvider: true,
              isAdmin: false,
              isActive: true
            })
          }
        },
        { provide: ProviderHomeService, useValue: { bookings: () => of([]) } },
        { provide: SlotsService, useValue: {} },
        {
          provide: AppointmentsOverviewService,
          useValue: {
            loadAppointments: () => of([]),
            updateNotes: () => of({} as Appointment),
            cancelBooking: () => of({} as Appointment),
            loadCanceledHistory: () => of([])
          }
        }
      ]
    });
    const fixture = TestBed.createComponent(AppointmentsComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.activeRole).toBe('client');
    expect(component.enhancedRoles).toEqual(['client']);
    const native: HTMLElement = fixture.nativeElement;
    expect(native.textContent).toContain('+ New appointment');
    expect(native.textContent).not.toContain('+ Add appointment slot');
    expect(native.textContent).not.toContain('As a service provider');
  });

  it('scopes enhanced appointments to the active provider role', () => {
    localStorage.setItem('baaam.enhanced.activeRole.enhanced-1', 'provider');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [AppointmentsComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            getCurrentUser: () => ({
              id: 'enhanced-1',
              firstName: 'Jamie',
              lastName: 'Lee',
              username: 'jamie',
              isClient: true,
              isServiceProvider: true,
              isAdmin: false,
              isActive: true
            })
          }
        },
        { provide: ProviderHomeService, useValue: { bookings: () => of([]) } },
        { provide: SlotsService, useValue: {} },
        {
          provide: AppointmentsOverviewService,
          useValue: {
            loadAppointments: () => of([]),
            updateNotes: () => of({} as Appointment),
            cancelBooking: () => of({} as Appointment),
            loadCanceledHistory: () => of([])
          }
        }
      ]
    });
    const fixture = TestBed.createComponent(AppointmentsComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.activeRole).toBe('provider');
    expect(component.enhancedRoles).toEqual(['provider']);
    const native: HTMLElement = fixture.nativeElement;
    expect(native.textContent).toContain('+ Add appointment slot');
    expect(native.textContent).not.toContain('+ New appointment');
    expect(native.textContent).not.toContain('As a client');
  });

});
