/**
 * Immediate-save delivery toggles (in-browser + reminder schedule).
 * Lives under Settings → Notifications; the Notifications tab is feed-only.
 */

import { Component, OnInit, inject } from '@angular/core';

import { NotificationPreferences } from '../../core/models/notification';
import { NotificationsService } from '../../core/services/notifications.service';
import { ToastService } from '../../core/services/toast.service';
import { UserSettingsService } from '../../core/services/user-settings.service';
import { LoadingComponent } from '../../core/components/loading/loading.component';

type SectionState = 'loading' | 'loaded' | 'error';
type PreferenceKey = keyof NotificationPreferences;

interface ReminderRow {
  readonly key: 'reminderDayBeforeEnabled' | 'reminderHourBeforeEnabled';
  readonly timing: string;
  readonly controlId: string;
  readonly labelId: string;
}

const REMINDER_ROWS: readonly ReminderRow[] = [
  {
    key: 'reminderDayBeforeEnabled',
    timing: '1 day before',
    controlId: 'settings-reminder-day',
    labelId: 'settings-reminder-day-label'
  },
  {
    key: 'reminderHourBeforeEnabled',
    timing: '1 hour before',
    controlId: 'settings-reminder-hour',
    labelId: 'settings-reminder-hour-label'
  }
];

@Component({
  selector: 'app-notification-delivery',
  standalone: true,
  imports: [LoadingComponent],
  templateUrl: './notification-delivery.component.html',
  styleUrl: './notification-delivery.component.css'
})
export class NotificationDeliveryComponent implements OnInit {
  private readonly settingsService = inject(UserSettingsService);
  private readonly notificationsService = inject(NotificationsService);
  private readonly toastService = inject(ToastService);

  readonly reminderRows = REMINDER_ROWS;

  private userId = '';
  preferences: NotificationPreferences | null = null;
  prefsState: SectionState = 'loading';
  prefsError: string | null = null;
  savingKey: PreferenceKey | null = null;
  saveError: string | null = null;

  get recipientSummary(): string {
    return 'In-browser · only you';
  }

  ngOnInit(): void {
    this.load();
  }

  retry(): void {
    this.load();
  }

  statusLabel(enabled: boolean): string {
    return enabled ? 'Enabled' : 'Disabled';
  }

  stateLabel(enabled: boolean): string {
    return enabled ? 'ON' : 'OFF';
  }

  isSaving(key: PreferenceKey): boolean {
    return this.savingKey === key;
  }

  isToggleBusy(key: PreferenceKey): boolean {
    return this.savingKey === key;
  }

  onToggle(key: PreferenceKey, next: boolean): void {
    if (!this.userId || !this.preferences || this.savingKey) return;
    if (this.preferences[key] === next) return;

    this.savingKey = key;
    this.saveError = null;

    this.notificationsService
      .updatePreferences(this.userId, { [key]: next } as Partial<NotificationPreferences>)
      .subscribe({
        next: (confirmed) => {
          this.preferences = { ...confirmed };
          this.savingKey = null;
          this.toastService.showNotificationSettingChanged(
            `${this.toggleLabel(key)} ${next ? 'enabled' : 'disabled'}.`
          );
        },
        error: (error: unknown) => {
          this.savingKey = null;
          this.saveError =
            error instanceof Error && error.message
              ? error.message
              : 'Could not save that preference. The last saved state is still shown.';
        }
      });
  }

  private toggleLabel(key: PreferenceKey): string {
    switch (key) {
      case 'inBrowserEnabled':
        return 'In-browser notifications';
      case 'reminderDayBeforeEnabled':
        return '1 day before reminder';
      case 'reminderHourBeforeEnabled':
        return '1 hour before reminder';
    }
  }

  private load(): void {
    this.prefsState = 'loading';
    this.prefsError = null;
    this.saveError = null;

    this.settingsService.getCurrentUser().subscribe({
      next: (user) => {
        this.userId = user.id;
        this.notificationsService.getPreferences(user.id).subscribe({
          next: (prefs) => {
            this.preferences = { ...prefs };
            this.prefsState = 'loaded';
          },
          error: (error: unknown) => {
            this.prefsState = 'error';
            this.prefsError =
              error instanceof Error && error.message
                ? error.message
                : 'Could not load notification preferences. Please try again.';
          }
        });
      },
      error: (error: unknown) => {
        this.prefsState = 'error';
        const detail = error instanceof Error && error.message ? ` (${error.message})` : '';
        this.prefsError = `Could not load your account${detail}. Preferences need it. Please try again.`;
      }
    });
  }
}
