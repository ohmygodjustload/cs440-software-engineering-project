/**
 * report.component.ts — admin reports at `/report`.
 *
 * Purpose: fetches admin appointments and accounts, then aggregates/filter/export
 * in the browser (appointments vs accounts modes). No dedicated report API.
 */

import { CommonModule, DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { LoadingComponent } from '../../core/components/loading/loading.component';
import { Appointment, AppointmentCategory, AppointmentStatus } from '../../core/models/appointment';
import { User } from '../../core/models/user';

export type ReportTarget = 'appointments' | 'accounts';
export type AccountTypeFilter = '' | 'client' | 'provider' | 'admin';

export interface AppointmentReportRow {
    id: string;
    title: string;
    category: AppointmentCategory;
    startDateTime: string;
    endDateTime: string;
    providerId: string;
    providerName: string;
    clientId: string;
    clientName: string;
    status: AppointmentStatus;
}

export interface AccountReportRow {
    id: string;
    fullName: string;
    username: string;
    email: string;
    accountTypes: string[];
    serviceTypes: string[];
    status: 'Active' | 'Inactive';
    appointmentsInPeriod: number;
    lastActivityDate: string | null;
}

export interface ReportSummaryItem {
    label: string;
    value: number;
}

@Component({
    selector: 'app-report',
    standalone: true,
    imports: [CommonModule, DatePipe, ReactiveFormsModule, LoadingComponent],
    templateUrl: './report.component.html',
    styleUrls: ['./report.component.css']
    })
    export class AdminReportsComponent implements OnInit {
    private readonly http = inject(HttpClient);

    appointments: Appointment[] = [];
    users: User[] = [];

    appointmentRows: AppointmentReportRow[] = [];
    accountRows: AccountReportRow[] = [];

    loading = false;
    error: string | null = null;
    reportGenerated = false;

    readonly pageSize = 10;
    currentPage = 1;

    readonly categories: readonly AppointmentCategory[] = ['Medical', 'Beauty', 'Fitness'];
    readonly appointmentStatuses: readonly AppointmentStatus[] = [
        'Available',
        'Booked',
        'Canceled'
    ];
    readonly accountStatuses: readonly ('Active' | 'Inactive')[] = ['Active', 'Inactive'];

    readonly filterForm = new FormGroup({
        reportType: new FormControl<ReportTarget>('appointments', { nonNullable: true }),
        search: new FormControl('', { nonNullable: true }),
        accountType: new FormControl<AccountTypeFilter>('', { nonNullable: true }),
        startDate: new FormControl('', { nonNullable: true }),
        endDate: new FormControl('', { nonNullable: true }),
        category: new FormControl<AppointmentCategory | ''>('', { nonNullable: true }),
        status: new FormControl('', { nonNullable: true }),
        showInactive: new FormControl(false, { nonNullable: true })
    });

    ngOnInit(): void {
        this.loadReportData();

        // Appointment and account reports use different status options, so
        // switching modes clears the status filter before rebuilding the report.
        this.filterForm.controls.reportType.valueChanges.subscribe(() => {
        this.filterForm.controls.status.setValue('', { emitEvent: false });
        this.generateReport();
        });

        this.filterForm.valueChanges.subscribe(() => {
        this.generateReport();
        });
    }

    get activeReportType(): ReportTarget {
        return this.filterForm.controls.reportType.value;
    }

    get statusOptions(): readonly string[] {
        return this.activeReportType === 'appointments'
        ? this.appointmentStatuses
        : this.accountStatuses;
    }

    get hasActiveFilters(): boolean {
        const { search, accountType, startDate, endDate, category, status, showInactive } =
        this.filterForm.getRawValue();
        return Boolean(
        search.trim() || accountType || startDate || endDate || category || status || showInactive
        );
    }

    get activeResultCount(): number {
        return this.activeReportType === 'appointments'
        ? this.appointmentRows.length
        : this.accountRows.length;
    }

    get summaryMetrics(): ReportSummaryItem[] {
        if (this.activeReportType === 'appointments') {
        return [
            { label: 'Total Appointments', value: this.appointmentRows.length },
            {
            label: 'Booked',
            value: this.appointmentRows.filter((row) => row.status === 'Booked').length
            },
            {
            label: 'Available',
            value: this.appointmentRows.filter((row) => row.status === 'Available').length
            },
            {
            label: 'Canceled',
            value: this.appointmentRows.filter(
                (row) => row.status === 'Canceled'
            ).length
            }
        ];
        }

        return [
        { label: 'Total Accounts', value: this.accountRows.length },
        {
            label: 'Clients',
            value: this.accountRows.filter((row) => row.accountTypes.includes('Client')).length
        },
        {
            label: 'Providers',
            value: this.accountRows.filter((row) => row.accountTypes.includes('Service Provider')).length
        }
        ];
    }

    loadReportData(): void {
        this.loading = true;
        this.error = null;

        forkJoin({
        appointments: this.http.get<Appointment[]>('/api/admin/appointments'),
        users: this.http.get<User[]>('/api/admin/accounts?includeInactive=true')
        }).subscribe({
        next: ({ appointments, users }) => {
            this.appointments = appointments ?? [];
            this.users = users ?? [];
            this.loading = false;
            this.generateReport();
        },
        error: () => {
            this.error = 'Failed to load reporting data.';
            this.loading = false;
        }
        });
    }

    generateReport(): void {
        if (this.activeReportType === 'appointments') {
        this.buildAppointmentReport();
        } else {
        this.buildAccountReport();
        }
        this.reportGenerated = true;
        this.currentPage = 1;
    }

    clearFilters(): void {
        this.filterForm.patchValue(
        {
            search: '',
            accountType: '',
            startDate: '',
            endDate: '',
            category: '',
            status: '',
            showInactive: false
        },
        { emitEvent: false }
        );
        this.generateReport();
    }

    exportCsv(): void {
        if (this.activeResultCount === 0) return;

        const lines: string[] = [];

        if (this.activeReportType === 'appointments') {
        lines.push('Appointment ID,Title,Category,Start Date,End Date,Provider,Client,Status');
        for (const row of this.appointmentRows) {
            lines.push(
            [
                row.id,
                row.title,
                row.category,
                row.startDateTime,
                row.endDateTime,
                row.providerName,
                row.clientName,
                row.status
            ]
                .map((cell) => this.escapeCsv(cell))
                .join(',')
            );
        }
        } else {
        lines.push(
            'Account ID,Name,Username,Email,Account Types,Service Categories,Status,Appointments In Period'
        );
        for (const row of this.accountRows) {
            lines.push(
            [
                row.id,
                row.fullName,
                row.username,
                row.email === '—' ? '' : row.email,
                row.accountTypes.join(' / '),
                row.serviceTypes.join(' / ') || 'None',
                row.status,
                String(row.appointmentsInPeriod)
            ]
                .map((cell) => this.escapeCsv(cell))
                .join(',')
            );
        }
        }

        // Prefix the CSV with a UTF-8 BOM so Excel recognizes the encoding.
        const csvContent = '\uFEFF' + lines.join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const dateStamp = new Date().toISOString().slice(0, 10);
        link.href = url;
        link.download = `${this.activeReportType}-report-${dateStamp}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    }

    get totalPages(): number {
        return Math.max(1, Math.ceil(this.activeResultCount / this.pageSize));
    }

    get pageNumbers(): number[] {
        if (this.totalPages <= 10) {
        return Array.from({ length: this.totalPages }, (_, index) => index + 1);
        }

        const pageGroupSize = 10;
        const currentGroup = Math.ceil(this.currentPage / pageGroupSize);
        const startPage = (currentGroup - 1) * pageGroupSize + 1;
        const endPage = Math.min(startPage + pageGroupSize - 1, this.totalPages);

        return Array.from({ length: endPage - startPage + 1 }, (_, index) => startPage + index);
    }

    get showPrevious(): boolean {
        if (this.totalPages <= 10) return false;
        return Math.ceil(this.currentPage / 10) > 1;
    }

    get showNext(): boolean {
        if (this.totalPages <= 10) return false;
        const currentGroup = Math.ceil(this.currentPage / 10);
        const startPage = (currentGroup - 1) * 10 + 1;
        return startPage + 10 <= this.totalPages;
    }

    previousPage(): void {
        if (this.showPrevious) {
        const currentGroup = Math.ceil(this.currentPage / 10);
        this.currentPage = Math.max((currentGroup - 2) * 10 + 1, 1);
        }
    }

    nextPage(): void {
        if (this.showNext) {
        const currentGroup = Math.ceil(this.currentPage / 10);
        this.currentPage = Math.min(currentGroup * 10 + 1, this.totalPages);
        }
    }

    selectPage(page: number): void {
        if (page >= 1 && page <= this.totalPages) {
        this.currentPage = page;
        }
    }

    get paginatedAppointments(): AppointmentReportRow[] {
        const start = (this.currentPage - 1) * this.pageSize;
        return this.appointmentRows.slice(start, start + this.pageSize);
    }

    get paginatedAccounts(): AccountReportRow[] {
        const start = (this.currentPage - 1) * this.pageSize;
        return this.accountRows.slice(start, start + this.pageSize);
    }

    private buildAppointmentReport(): void {
        const { search, accountType, startDate, endDate, category, status } =
        this.filterForm.getRawValue();
        const term = search.trim().toLowerCase();
        const userById = new Map<string, User>(this.users.map((user) => [user.id, user]));

        this.appointmentRows = this.appointments
        .map((appt): AppointmentReportRow => {
            const provider = userById.get(appt.providerId);
            const client = appt.userId ? userById.get(appt.userId) : undefined;

            return {
            id: appt.id,
            title: appt.title || 'Untitled Appointment',
            category: appt.category,
            startDateTime: appt.startDateTime,
            endDateTime: appt.endDateTime,
            providerId: appt.providerId,
            providerName:
                appt.providerName?.trim() ||
                // Fall back to the resolved provider user's name, then to 'Unassigned'
                // when neither the snapshot nor the user record has a name.
                (provider ? `${provider.firstName} ${provider.lastName}`.trim() : 'Unassigned'),
            clientId: appt.userId ?? '',
            clientName: client
                ? `${client.firstName} ${client.lastName}`.trim()
                : appt.userId
                ? 'Unknown Client'
                : '',
            status: appt.status
            };
        })
        .filter((row) => {
            const matchesSearch =
            !term ||
            `${row.title} ${row.providerName} ${row.clientName} ${row.category} ${row.status}`
                .toLowerCase()
                .includes(term);
            const matchesDate = this.isWithinDateRange(row.startDateTime, startDate, endDate);
            const matchesCategory = !category || row.category === category;
            const matchesStatus = !status || row.status === status;
            const matchesAccountType = this.matchesAppointmentAccountType(
            row,
            accountType,
            userById
            );

            return (
            matchesSearch &&
            matchesDate &&
            matchesCategory &&
            matchesStatus &&
            matchesAccountType
            );
        })
        .sort((a, b) => b.startDateTime.localeCompare(a.startDateTime));
    }

    private buildAccountReport(): void {
        const { search, accountType, startDate, endDate, category, status, showInactive } =
        this.filterForm.getRawValue();
        const term = search.trim().toLowerCase();
        const hasDateFilter = Boolean(startDate || endDate);

        this.accountRows = this.users
        .map((user): AccountReportRow => {
            const serviceTypes = user.serviceTypes ?? [];
            const accountTypes = this.resolveAccountTypes(user);
            const isUserActive = Boolean(user.isActive);

            // Count participation by client/provider ID. The period/category
            // filters apply to those appointments, and date-filtered accounts
            // must have at least one matching appointment.
            const userAppointmentsInPeriod = this.appointments.filter((appt) => {
            const isParticipant = appt.userId === user.id || appt.providerId === user.id;
            if (!isParticipant) return false;
            const matchesPeriod = this.isWithinDateRange(appt.startDateTime, startDate, endDate);
            const matchesApptCategory = !category || appt.category === category;
            return matchesPeriod && matchesApptCategory;
            });

            const sortedDates = userAppointmentsInPeriod
            .map((appt) => appt.startDateTime)
            .sort((a, b) => b.localeCompare(a));

            return {
            id: user.id,
            fullName: `${user.firstName} ${user.lastName}`.trim() || user.username,
            username: user.username,
            email: user.email || '—',
            accountTypes,
            serviceTypes,
            status: isUserActive ? 'Active' : 'Inactive',
            appointmentsInPeriod: userAppointmentsInPeriod.length,
            lastActivityDate: sortedDates[0] ?? null
            };
        })
        .filter((row, index) => {
            const rawUser = this.users[index];
            const isUserActive = Boolean(rawUser.isActive);

            const matchesSearch =
            !term ||
            `${row.fullName} ${row.username} ${row.email} ${row.accountTypes.join(' ')} ${row.serviceTypes.join(' ')}`
                .toLowerCase()
                .includes(term);

            const matchesAccountType =
            !accountType ||
            (accountType === 'client' && Boolean(rawUser.isClient)) ||
            (accountType === 'provider' && Boolean(rawUser.isServiceProvider)) ||
            (accountType === 'admin' && Boolean(rawUser.isAdmin));

            const matchesStatus = !status || row.status === status;

            const matchesActiveVisibility =
            showInactive || status === 'Inactive' || isUserActive;

            // An account matches a category filter when it offers that category
            // or has an appointment in that category during the selected period.
            const matchesCategory =
            !category ||
            row.serviceTypes.includes(category) ||
            row.appointmentsInPeriod > 0;

            const matchesDatePeriod = !hasDateFilter || row.appointmentsInPeriod > 0;

            return (
            matchesSearch &&
            matchesAccountType &&
            matchesStatus &&
            matchesActiveVisibility &&
            matchesCategory &&
            matchesDatePeriod
            );
        });
    }

    private matchesAppointmentAccountType(
        row: AppointmentReportRow,
        accountType: AccountTypeFilter,
        userById: Map<string, User>
    ): boolean {
        if (!accountType) return true;

        const provider = userById.get(row.providerId);
        const client = row.clientId ? userById.get(row.clientId) : undefined;

        // A raw provider/client ID is enough for these classifications when
        // the related user record is unavailable. Admins must be resolved,
        // because provider/client IDs cannot prove an account has admin access.
        if (accountType === 'provider') {
        return Boolean(provider?.isServiceProvider || row.providerId);
        }
        if (accountType === 'client') {
        return Boolean(client?.isClient || row.clientId);
        }
        if (accountType === 'admin') {
        return Boolean(provider?.isAdmin || client?.isAdmin);
        }
        return true;
    }

    private resolveAccountTypes(user: User): string[] {
        const types: string[] = [];
        if (user.isClient) types.push('Client');
        if (user.isServiceProvider) types.push('Service Provider');
        if (user.isAdmin) types.push('Admin');
        return types.length > 0 ? types : ['Standard'];
    }

    // Compare the ISO timestamp's YYYY-MM-DD portion lexicographically so
    // both the start and end date boundaries are inclusive.
    private isWithinDateRange(isoTimestamp: string, startDate: string, endDate: string): boolean {
        if (!isoTimestamp) return false;
        const datePart = isoTimestamp.slice(0, 10);
        if (startDate && datePart < startDate) return false;
        if (endDate && datePart > endDate) return false;
        return true;
    }

    private escapeCsv(value: string): string {
        const escaped = String(value ?? '').replace(/"/g, '""');
        return `"${escaped}"`;
    }
}
