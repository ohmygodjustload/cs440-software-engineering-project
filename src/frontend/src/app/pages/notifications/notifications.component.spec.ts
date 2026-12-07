/**
 * notifications.component.spec.ts — feed-only Notifications page.
 */

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { User } from '../../core/models/user';
import { NotificationsService } from '../../core/services/notifications.service';
import { UserSettingsService } from '../../core/services/user-settings.service';
import { NotificationsComponent } from './notifications.component';

const demoUser: User = {
  id: 'user-1',
  firstName: 'Jane',
  lastName: 'Porter',
  username: 'JanePorter123',
  email: 'jane@example.com',
  phone: '456-456-4567',
  isClient: true,
  isServiceProvider: false,
  isAdmin: false
};

const historyItems = [
  {
    id: 'n2',
    userId: 'user-1',
    event: 'appointment-edited' as const,
    eventLabel: 'Appointment edited',
    message: 'Haircut',
    appointmentId: 'a2',
    createdAt: '2026-09-18T15:40:00Z',
    isRead: true
  },
  {
    id: 'n1',
    userId: 'user-1',
    event: 'appointment-created' as const,
    eventLabel: 'Appointment created',
    message: 'Annual physical',
    appointmentId: 'a1',
    createdAt: '2026-09-19T09:16:00Z',
    isRead: false
  }
];

function configure(
  settingsStub: Partial<UserSettingsService>,
  notificationsStub: Partial<NotificationsService>
): ComponentFixture<NotificationsComponent> {
  TestBed.configureTestingModule({
    imports: [NotificationsComponent],
    providers: [
      { provide: UserSettingsService, useValue: settingsStub },
      { provide: NotificationsService, useValue: notificationsStub }
    ]
  });
  const fixture = TestBed.createComponent(NotificationsComponent);
  fixture.detectChanges();
  return fixture;
}

function loadedFixture(): ComponentFixture<NotificationsComponent> {
  return configure(
    { getCurrentUser: () => of(demoUser) },
    {
      getNotifications: () => of([...historyItems]),
      markAllRead: () => of({ updated: 1 })
    }
  );
}

describe('NotificationsComponent', () => {
  it('should render the feed heading without delivery preference controls', () => {
    const fixture = loadedFixture();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h1')?.textContent).toBe('Notifications');
    expect(root.textContent).toContain('Review recent appointment alerts');
    expect(root.querySelector('#notifications-inbrowser')).toBeNull();
    expect(root.textContent).not.toContain('Reminder schedule');
  });

  it('should render real history records newest first with read state', () => {
    const fixture = loadedFixture();
    const rows = Array.from(
      fixture.nativeElement.querySelectorAll('.notifications-history__row')
    ).map((r) => (r as HTMLElement).textContent ?? '');
    expect(rows.length).toBe(2);
    expect(rows[0]).toContain('Appointment created');
    expect(rows[0]).toContain('Unread');
    expect(rows[1]).toContain('Appointment edited');
    expect(fixture.componentInstance.history[0].id).toBe('n1');
  });

  it('should show the empty state when there is no history', () => {
    const fixture = configure(
      { getCurrentUser: () => of(demoUser) },
      { getNotifications: () => of([]) }
    );
    expect(fixture.nativeElement.textContent).toContain('No New Notifications!');
  });

  it('should disable mark-all-read with no unread and update on success', () => {
    const fixture = loadedFixture();
    const component = fixture.componentInstance;
    const button = fixture.nativeElement.querySelector(
      '.notifications-mark'
    ) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    component.markAllRead();
    fixture.detectChanges();
    expect(component.unreadCount).toBe(0);
    expect(fixture.nativeElement.textContent).toContain('marked as read');
    expect(button.disabled).toBe(true);
  });

  it('should preserve read state when mark-all-read fails', () => {
    const fixture = configure(
      { getCurrentUser: () => of(demoUser) },
      {
        getNotifications: () => of([...historyItems]),
        markAllRead: () => throwError(() => new Error('bulk down'))
      }
    );
    const component = fixture.componentInstance;
    component.markAllRead();
    fixture.detectChanges();
    expect(component.unreadCount).toBe(1);
    expect(component.markAllReadError).toContain('bulk down');
  });

  it('should format timestamps', () => {
    const fixture = loadedFixture();
    expect(fixture.componentInstance.formatTimestamp('2026-09-19T09:16:00Z')).toContain('Sep 19');
    expect(fixture.componentInstance.formatTimestamp('not-a-date')).toBe('not-a-date');
  });
});
