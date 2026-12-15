/**
 * accounts.component.ts — admin account directory at `/accounts`.
 *
 * Purpose: search/list accounts via `/api/admin/accounts` and terminate non-admin
 * accounts through `/api/admin/accounts/{id}/deactivate` (cancels future bookings).
 */

import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule} from '@angular/forms';
import { RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';

import { User } from '../../core/models/user';
import { LoadingComponent } from '../../core/components/loading/loading.component';

@Component({
  selector: 'app-accounts',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule, LoadingComponent],
  templateUrl: './accounts.component.html',
  styleUrls: ['./accounts.component.css']
})
export class AccountsComponent implements OnInit {
  private readonly http = inject(HttpClient);

  accounts: User[] = [];
  filteredAccounts: User[] = [];
  loading = false;
  error: string | null = null;
  selectedAccount: User | null = null;
  deactivating = false;
  deactivationError = '';
  successMessage = '';

  openDeactivation(account: User, dialog: HTMLDialogElement): void {
    this.selectedAccount = account;
    this.deactivationError = '';
    this.successMessage = '';
    dialog.showModal();
  }

  confirmDeactivation(dialog: HTMLDialogElement): void {
    const account = this.selectedAccount;

    if (!account || this.deactivating) return;

    this.deactivating = true;
    this.deactivationError = '';

    // The backend blocks access and processes future bookings while retaining account history.
    this.http.post<{ canceledCount: number }>(
      `/api/admin/accounts/${encodeURIComponent(account.id)}/deactivate`, {}
    ).subscribe({
      next: result => {
        account.isActive = false;
        this.filterAccounts();

        this.successMessage =
          `${account.firstName} ${account.lastName} was deactivated. ` +
          `${result.canceledCount} future booking(s) canceled.`;

        this.deactivating = false;
        dialog.close();
        this.selectedAccount = null;
      },
      error: error => {
        const body = error.error;

        this.deactivationError =
          typeof body === 'string'
            ? body
            : body?.message ||
              'Deactivation could not be completed. Refresh accounts before retrying.';

        this.deactivating = false;

        // The server may have deactivated the account before a later
        // cancellation failed. Reload its actual state.
        this.loadAccounts();
      }
    });
  }

  get categories(): readonly string[] {
    return ['Client', 'Service Provider', 'Admin'];
  }

  searchForm = new FormGroup({
    search: new FormControl(''),
    accountType: new FormControl('all')
  });

  ngOnInit(): void {
    this.loadAccounts();
    this.searchForm.valueChanges.subscribe(() => this.filterAccounts());
  }

  getAccountType(account: User): string {
    if (account.isAdmin) return 'Admin';
    // Check both roles before either individual role so enhanced accounts show both.
    if (account.isClient && account.isServiceProvider) return 'Client and Provider';
    if (account.isClient) return 'Client';
    if (account.isServiceProvider) return 'Service Provider';
    return 'Unknown';
  }

  loadAccounts(): void {
    this.loading = true;
    this.error = null;
    // keep inactive accounts visible so admins can review retained account records
    this.http.get<User[]>('/api/admin/accounts?includeInactive=true').subscribe({      next: (accounts) => {
        this.accounts = accounts ?? [];
        this.filterAccounts();
        this.loading = false;
      },
      error: () => {
        this.error = 'Failed to load accounts.';
        this.loading = false;
      }
    });
  }

  filterAccounts(): void {
    const { search, accountType } = this.searchForm.value;
    const searchString = (search || '').toLowerCase().trim();
    this.filteredAccounts = this.accounts.filter((account) => {
      const matchesSearch =
        !searchString ||
        account.firstName.toLowerCase().includes(searchString) ||
        account.lastName.toLowerCase().includes(searchString) ||
        account.username.toLowerCase().includes(searchString) ||
        (account.email ?? '').toLowerCase().includes(searchString);
      const type = this.getAccountType(account);
      const matchesType =
        !accountType || accountType === 'all' || type.toLowerCase() === accountType.toLowerCase();
      return matchesSearch && matchesType;
    });
  }
}
