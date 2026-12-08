import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { User } from '../../core/models/user';
import { NotificationsService } from '../../core/services/notifications.service';
import { UserSettingsService } from '../../core/services/user-settings.service';
import { NotificationDeliveryComponent } from './notification-delivery.component';

const demoUser: User = {
  id: 'user-1',
  firstName: 'Jane',
  lastName: 'Porter',
  username: 'JanePorter123',
  email: 'jane@example.com',
  isClient: true,
  isServiceProvider: false,
  isAdmin: false
};

const loadedPrefs = {
  inBrowserEnabled: true,
  reminderDayBeforeEnabled: false,
  reminderHourBeforeEnabled: true
};

function configure(
  notificationsStub: Partial<NotificationsService>
): ComponentFixture<NotificationDeliveryComponent> {
  TestBed.configureTestingModule({
    imports: [NotificationDeliveryComponent],
    providers: [
      { provide: UserSettingsService, useValue: { getCurrentUser: () => of(demoUser) } },
      { provide: NotificationsService, useValue: notificationsStub }
    ]
  });
  const fixture = TestBed.createComponent(NotificationDeliveryComponent);
  fixture.detectChanges();
  return fixture;
}

describe('NotificationDeliveryComponent', () => {
  it('reflects saved preference states', () => {
    const fixture = configure({
      getPreferences: () => of({ ...loadedPrefs }),
      updatePreferences: (_id, patch) => of({ ...loadedPrefs, ...patch })
    });
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('#settings-reminder-day')?.getAttribute('aria-checked')).toBe('false');
    expect(root.querySelector('#settings-reminder-hour')?.getAttribute('aria-checked')).toBe('true');
    expect(root.textContent).toContain('In-browser notifications');
  });

  it('patches only the toggled preference key', () => {
    const seen: object[] = [];
    const fixture = configure({
      getPreferences: () => of({ ...loadedPrefs }),
      updatePreferences: (_id, patch) => {
        seen.push(patch);
        return of({ ...loadedPrefs, ...patch });
      }
    });
    fixture.componentInstance.onToggle('reminderDayBeforeEnabled', true);
    expect(seen).toEqual([{ reminderDayBeforeEnabled: true }]);
    expect(fixture.componentInstance.preferences?.reminderDayBeforeEnabled).toBe(true);
  });

  it('keeps the prior state when saving fails', () => {
    const fixture = configure({
      getPreferences: () => of({ ...loadedPrefs }),
      updatePreferences: () => throwError(() => new Error('offline'))
    });
    fixture.componentInstance.onToggle('inBrowserEnabled', false);
    fixture.detectChanges();
    expect(fixture.componentInstance.preferences?.inBrowserEnabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('offline');
  });
});
