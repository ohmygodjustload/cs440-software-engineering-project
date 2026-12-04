import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Appointment } from '../../core/models/appointment';
import { User } from '../../core/models/user';
import { AdminReportsComponent } from './report.component';

describe('AdminReportsComponent', () => {
    let fixture: ComponentFixture<AdminReportsComponent>;
    let http: HttpTestingController;

    const mockUsers: User[] = [
        {
        id: 'u1',
        firstName: 'Jane',
        lastName: 'Porter',
        username: 'jporter',
        email: 'jane@example.com',
        isClient: true,
        isServiceProvider: false,
        isAdmin: false,
        isActive: true,
        serviceTypes: []
        },
        {
        id: 'u2',
        firstName: 'Dr. Sam',
        lastName: 'Taylor',
        username: 'staylor',
        email: 'sam@example.com',
        isClient: false,
        isServiceProvider: true,
        isAdmin: false,
        isActive: true,
        serviceTypes: []
        },
        {
        id: 'u3',
        firstName: 'Alex',
        lastName: 'Morgan',
        username: 'amorgan',
        email: 'alex@example.com',
        isClient: false,
        isServiceProvider: false,
        isAdmin: true,
        isActive: false,
        serviceTypes: []
        }
    ];

    const mockAppointments: Appointment[] = [
        {
        id: 'a1',
        title: 'Annual Checkup',
        category: 'Medical',
        startDateTime: '2026-11-10T09:00:00Z',
        endDateTime: '2026-11-10T09:30:00Z',
        providerId: 'u2',
        providerName: 'Dr. Sam Taylor',
        userId: 'u1',
        status: 'Completed'
        },
        {
        id: 'a2',
        title: 'Personal Training Session',
        category: 'Fitness',
        startDateTime: '2026-11-20T14:00:00Z',
        endDateTime: '2026-11-20T15:00:00Z',
        providerId: 'u3',
        userId: 'u1',
        status: 'Canceled'
        }
    ];

    beforeEach(() => {
        TestBed.configureTestingModule({
        imports: [AdminReportsComponent],
        providers: [provideHttpClient(), provideHttpClientTesting()]
        });
        fixture = TestBed.createComponent(AdminReportsComponent);
        http = TestBed.inject(HttpTestingController);
        fixture.detectChanges();
    });

    afterEach(() => http.verify());

    function flushInitialData(appointments = mockAppointments, users = mockUsers): void {
        http.expectOne('/api/admin/appointments').flush(appointments);
        http.expectOne('/api/admin/accounts?includeInactive=true').flush(users);
    }


    it('generates an appointments report and filters by date, category, and status', () => {
        flushInitialData();
        const component = fixture.componentInstance;

        expect(component.activeReportType).toBe('appointments');
        expect(component.appointmentRows.length).toBe(2);

        component.filterForm.patchValue({
        startDate: '2026-11-01',
        endDate: '2026-11-15',
        category: 'Medical',
        status: 'Completed'
        });

        expect(component.appointmentRows.length).toBe(1);
        expect(component.appointmentRows[0].id).toBe('a1');
        expect(component.appointmentRows[0].clientName).toBe('Jane Porter');
    });

    it('switches to accounts report and filters by account type, status, and reporting period', () => {
        flushInitialData();
        const component = fixture.componentInstance;

        component.filterForm.controls.reportType.setValue('accounts');
        expect(component.accountRows.length).toBe(2);

        component.filterForm.patchValue({
        accountType: 'provider',
        status: 'Active',
        startDate: '2026-11-01',
        endDate: '2026-11-30'
        });

        expect(component.accountRows.length).toBe(1);
        expect(component.accountRows[0].id).toBe('u2');
        expect(component.accountRows[0].appointmentsInPeriod).toBe(1);
    });

    it('filters appointments by account type (e.g., admin participants)', () => {
        flushInitialData();
        const component = fixture.componentInstance;

        component.filterForm.controls.accountType.setValue('admin');

        expect(component.appointmentRows.length).toBe(1);
        expect(component.appointmentRows[0].id).toBe('a2');
    });

    it('paginates report rows in groups of ten and resets page on filter change', () => {
        const manyAppointments: Appointment[] = Array.from({ length: 12 }, (_, index) => ({
        id: `appt-${index + 1}`,
        title: `Session ${index + 1}`,
        category: 'Beauty',
        startDateTime: `2026-11-${String(index + 1).padStart(2, '0')}T10:00:00Z`,
        endDateTime: `2026-11-${String(index + 1).padStart(2, '0')}T11:00:00Z`,
        providerId: 'u2',
        userId: 'u1',
        status: 'Booked'
        }));

        flushInitialData(manyAppointments, mockUsers);
        const component = fixture.componentInstance;

        expect(component.totalPages).toBe(2);
        expect(component.paginatedAppointments.length).toBe(10);

        component.selectPage(2);
        expect(component.currentPage).toBe(2);
        expect(component.paginatedAppointments.length).toBe(2);

        component.filterForm.controls.status.setValue('Booked');
        expect(component.currentPage).toBe(1);
    });

    it('clears all active filters without resetting the report type', () => {
        flushInitialData();
        const component = fixture.componentInstance;

        component.filterForm.patchValue({
        reportType: 'accounts',
        accountType: 'client',
        category: 'Medical',
        status: 'Active'
        });

        component.clearFilters();

        expect(component.activeReportType).toBe('accounts');
        expect(component.hasActiveFilters).toBeFalse();
        expect(component.accountRows.length).toBe(2);
    });

    it('filters both appointments and accounts using the keyword search field', () => {
        flushInitialData();
        const component = fixture.componentInstance;

        // 1. Keyword search on Appointments report (matches title, provider, or client)
        component.filterForm.controls.search.setValue('sam taylor');
        expect(component.appointmentRows.length).toBe(1);
        expect(component.appointmentRows[0].id).toBe('a1');

        component.filterForm.controls.search.setValue('training');
        expect(component.appointmentRows.length).toBe(1);
        expect(component.appointmentRows[0].id).toBe('a2');

        // 2. Switch to Accounts report and search active accounts by username
        component.filterForm.patchValue({
        reportType: 'accounts',
        search: 'jporter'
        });
        expect(component.accountRows.length).toBe(1);
        expect(component.accountRows[0].id).toBe('u1');

        // 3. Enable showInactive to find inactive accounts via keyword search
        component.filterForm.patchValue({
        showInactive: true,
        search: 'alex@example.com'
        });
        expect(component.accountRows.length).toBe(1);
        expect(component.accountRows[0].id).toBe('u3');

        // 4. Clearing filters resets search and showInactive back to active-only accounts
        component.clearFilters();
        expect(component.filterForm.controls.search.value).toBe('');
        expect(component.filterForm.controls.showInactive.value).toBeFalse();
        expect(component.accountRows.length).toBe(2);
    });


    it('hides inactive accounts by default and reveals them when showInactive is checked', () => {
        flushInitialData();
        const component = fixture.componentInstance;

        component.filterForm.controls.reportType.setValue('accounts');
        expect(component.accountRows.length).toBe(2);
        expect(component.accountRows.every((row) => row.status === 'Active')).toBeTrue();

        component.filterForm.controls.showInactive.setValue(true);
        expect(component.accountRows.length).toBe(3);
        expect(component.accountRows.some((row) => row.id === 'u3' && row.status === 'Inactive')).toBeTrue();
    });

});
