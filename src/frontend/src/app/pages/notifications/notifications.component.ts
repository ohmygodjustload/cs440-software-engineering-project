/**
 * notifications.component.ts — NotificationsComponent at "/notifications".
 * Feed-only: delivery preferences live under Settings → Notifications.
 */

import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';

import {
  AppNotification,
  NOTIFICATION_EVENT_LABELS
} from '../../core/models/notification';
import { User } from '../../core/models/user';
import { NotificationsService } from '../../core/services/notifications.service';
import { UserSettingsService } from '../../core/services/user-settings.service';
import { LoadingComponent } from '../../core/components/loading/loading.component';

type SectionState = 'loading' | 'loaded' | 'error';

@Component({
  selector: 'app-notifications',
  imports: [CommonModule, LoadingComponent],
  templateUrl: './notifications.component.html',
  styleUrl: './notifications.component.css'
})
export class NotificationsComponent implements OnInit {
  private readonly settingsService = inject(UserSettingsService);
  private readonly notificationsService = inject(NotificationsService);

  currentUser: User | null = null;
  userState: SectionState = 'loading';
  userError: string | null = null;

  history: AppNotification[] = [];
  historyState: SectionState = 'loading';
  historyError: string | null = null;

  markAllReadSaving = false;
  markAllReadError: string | null = null;
  markAllReadDone = false;
  missedBannerDismissed = false;

  get showMissedBanner(): boolean {
    return !this.isAdmin && !this.missedBannerDismissed && this.unreadCount > 1;
  }

  ngOnInit(): void {
    this.loadAll();
  }

  get unreadCount(): number {
    return this.history.filter((item) => !item.isRead).length;
  }

  get isAdmin(): boolean {
    return this.currentUser?.isAdmin === true;
  }

  get canMarkAllRead(): boolean {
    return (
      this.historyState === 'loaded' &&
      this.unreadCount > 0 &&
      !this.markAllReadSaving
    );
  }

  dismissMissedBanner(): void {
    this.missedBannerDismissed = true;
  }

  retryUser(): void {
    this.loadAll();
  }

  retryHistory(): void {
    if (!this.currentUser) {
      this.loadAll();
      return;
    }
    this.loadHistory(this.currentUser.id);
  }

  eventLabel(item: AppNotification): string {
    if (item.eventLabel?.trim()) {
      return item.eventLabel;
    }
    return NOTIFICATION_EVENT_LABELS[item.event] ?? item.event;
  }

  formatTimestamp(iso: string): string {
    const time = new Date(iso).getTime();
    if (Number.isNaN(time)) {
      return iso;
    }
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    }).format(new Date(iso));
  }

  markAllRead(): void {
    if (!this.currentUser || !this.canMarkAllRead) {
      return;
    }
    this.markAllReadSaving = true;
    this.markAllReadError = null;
    this.markAllReadDone = false;

    this.notificationsService.markAllRead(this.currentUser.id).subscribe({
      next: () => {
        this.history = this.history.map((item) => ({ ...item, isRead: true }));
        this.markAllReadSaving = false;
        this.markAllReadDone = true;
      },
      error: (error: unknown) => {
        this.markAllReadSaving = false;
        this.markAllReadError =
          error instanceof Error && error.message
            ? error.message
            : 'Could not mark notifications as read. Read states are unchanged.';
      }
    });
  }

  private loadAll(): void {
    this.userState = 'loading';
    this.userError = null;
    this.historyState = 'loading';
    this.historyError = null;
    this.markAllReadError = null;
    this.markAllReadDone = false;

    this.settingsService.getCurrentUser().subscribe({
      next: (user) => {
        this.currentUser = user;
        this.userState = 'loaded';
        this.loadHistory(user.id);
      },
      error: (error: unknown) => {
        this.userState = 'error';
        const detail = error instanceof Error && error.message ? ` (${error.message})` : '';
        this.userError = `Could not load your account${detail}. History needs it. Please try again.`;
        this.historyState = 'error';
        this.historyError = 'History needs your account to load first.';
      }
    });
  }

  private loadHistory(userId: string): void {
    this.historyState = 'loading';
    this.historyError = null;
    this.markAllReadError = null;
    this.markAllReadDone = false;

    this.notificationsService.getNotifications(userId).subscribe({
      next: (items: AppNotification[]) => {
        this.history = [...items].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        this.historyState = 'loaded';
      },
      error: (error: unknown) => {
        this.historyState = 'error';
        this.historyError =
          error instanceof Error && error.message
            ? error.message
            : 'Could not load notification history. Please try again.';
      }
    });
  }
}
