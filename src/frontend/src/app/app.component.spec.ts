/**
 * app.component.spec.ts — unit tests for AppComponent, the application shell.
 *
 * Purpose: guards the parts of the shell the rest of the team depends on — the application name in
 * the top bar, one navigation link per destination (in order), the Help link in the account chip,
 * the router outlet that pages are rendered into, the unread-notification emphasis on the
 * Notifications/Activity tab, the route fade behavior, and the enhanced-account navigation.
 * Adding a destination to the menu means updating this test as well.
 */

import { Component } from '@angular/core';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import {
  ComponentFixture,
  discardPeriodicTasks,
  fakeAsync,
  TestBed,
  tick
} from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';

import { AuthService } from './core/services/auth.service';
import { ToastService } from './core/services/toast.service';
import { NotificationsService } from './core/services/notifications.service';
import { AppComponent } from './app.component';
import { AppNotification } from './core/models/notification';
import { User } from './core/models/user';

describe('AppComponent', () => {
  let authService: jasmine.SpyObj<AuthService>;
  let toastService: jasmine.SpyObj<ToastService>;
  let notificationsService: jasmine.SpyObj<NotificationsService>;

  beforeEach(async () => {
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['clearToken', 'getCurrentUser']);
    authService.getCurrentUser.and.returnValue(null);
    toastService = jasmine.createSpyObj<ToastService>('ToastService', ['clear', 'showLoggedOut']);
    notificationsService = jasmine.createSpyObj<NotificationsService>('NotificationsService', ['getNotifications']);

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),

        { provide: AuthService, useValue: authService },
        { provide: ToastService, useValue: toastService },
        { provide: NotificationsService, useValue: notificationsService }
      ]
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should expose the application title', () => {
    const fixture = TestBed.createComponent(AppComponent);

    expect(fixture.componentInstance.title).toBe('BAAAM Scheduling System');
  });

  it('should render the application title in the top bar', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const brand = fixture.nativeElement.querySelector('.app-brand') as HTMLElement | null;

    expect(brand?.textContent).toContain('BAAAM Scheduling System');
  });

  it('should render one navigation link per destination, in order', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const links = Array.from(
      fixture.nativeElement.querySelectorAll('.app-nav__link')
    ) as HTMLAnchorElement[];

    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Home',
      'Calendar',
      'Appointments',
      'Notifications',
      'Statistics',
      'Settings'
    ]);
  });

  it('should omit notifications from the admin navigation', () => {
    authService.getCurrentUser.and.returnValue({
      id: 'admin-id',
      firstName: 'Admin',
      lastName: 'User',
      username: 'admin',
      isClient: false,
      isServiceProvider: false,
      isAdmin: true
    });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const links = Array.from(
      fixture.nativeElement.querySelectorAll('.app-nav__link')
    ) as HTMLAnchorElement[];

    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Home',
      'Requests',
      'Accounts',
      'Appointments',
      'Activity',
      'Report',
    ]);
  });

  it('should render the router outlet used by the routed pages', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('router-outlet')).not.toBeNull();
  });

  it('should wrap the router outlet in the fading page container', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const container = fixture.nativeElement.querySelector('.app-route') as HTMLElement | null;

    expect(container).not.toBeNull();
    expect(container?.querySelector('router-outlet')).not.toBeNull();
  });

  it('should render signed-in account initials and display name', () => {
    authService.getCurrentUser.and.returnValue({
      id: 'user-id',
      firstName: 'Jane',
      lastName: 'Porter',
      username: 'JanePorter123',
      isClient: true,
      isServiceProvider: false,
      isAdmin: false
    });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const account = fixture.nativeElement.querySelector('.app-account') as HTMLElement | null;

    expect(account?.textContent).toContain('JP');
    expect(account?.textContent).toContain('Jane Porter');
    expect(account?.textContent).toContain('Sign out');
  });

  it('should render a Help link to /help for client, provider, and admin users', () => {
    const roles = [
      {
        id: 'client-id',
        firstName: 'Jane',
        lastName: 'Porter',
        username: 'JanePorter123',
        isClient: true,
        isServiceProvider: false,
        isAdmin: false
      },
      {
        id: 'provider-id',
        firstName: 'John',
        lastName: 'Smith',
        username: 'JohnSmith123',
        isClient: false,
        isServiceProvider: true,
        isAdmin: false
      },
      {
        id: 'admin-id',
        firstName: 'Ada',
        lastName: 'Admin',
        username: 'AdaAdmin123',
        isClient: false,
        isServiceProvider: false,
        isAdmin: true
      }
    ];

    for (const user of roles) {
      authService.getCurrentUser.and.returnValue(user);
      const fixture = TestBed.createComponent(AppComponent);
      fixture.detectChanges();

      const helpLink = fixture.nativeElement.querySelector(
        '.app-account__help'
      ) as HTMLAnchorElement | null;

      expect(helpLink).withContext(`${user.username} Help link`).not.toBeNull();
      expect(helpLink?.textContent?.trim()).toBe('Help');
      expect(helpLink?.getAttribute('href')).toBe('/help');
    }
  });

  it('should mark the header as wide only for the longer enhanced menu', () => {
    const header = (user: User) => {
      authService.getCurrentUser.and.returnValue(user);
      const fixture = TestBed.createComponent(AppComponent);
      fixture.detectChanges();
      return fixture.nativeElement.querySelector('.app-header') as HTMLElement;
    };
    const base = { id: 'u', firstName: 'A', lastName: 'B', username: 'ab', isAdmin: false };

    expect(header({ ...base, isClient: true, isServiceProvider: false }).classList)
      .not.toContain('app-header--wide-nav');
    expect(header({ ...base, isClient: false, isServiceProvider: true }).classList)
      .not.toContain('app-header--wide-nav');
    expect(header({ ...base, isClient: true, isServiceProvider: true }).classList)
      .toContain('app-header--wide-nav');
  });

  it('should clear auth state when signing out', () => {
    const fixture = TestBed.createComponent(AppComponent);

    fixture.componentInstance.signOut();

    expect(authService.clearToken).toHaveBeenCalled();
  });

  it('should clear stale popups then show the logout popup when signing out', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const order: string[] = [];
    toastService.clear.and.callFake(() => {
      order.push('clear');
    });
    toastService.showLoggedOut.and.callFake(() => {
      order.push('showLoggedOut');
      return 'toast-1';
    });

    fixture.componentInstance.signOut();

    expect(toastService.clear).toHaveBeenCalled();
    expect(toastService.showLoggedOut).toHaveBeenCalled();
    expect(order).toEqual(['clear', 'showLoggedOut']);
  });

  describe('notification badge', () => {
    const signedInUser = {
      id: 'user-id',
      firstName: 'Jane',
      lastName: 'Porter',
      username: 'JanePorter123',
      isClient: true,
      isServiceProvider: false,
      isAdmin: false
    };

    const adminUser = {
      ...signedInUser,
      id: 'admin-id',
      isClient: false,
      isServiceProvider: false,
      isAdmin: true
    };

    const unreadNotification: AppNotification = {
      id: 'n1',
      userId: 'user-id',
      event: 'appointment-created',
      eventLabel: 'Appointment created',
      message: 'Annual physical',
      createdAt: '2026-09-18T15:40:00Z',
      isRead: false
    };

    beforeEach(() => {
      authService.getCurrentUser.and.returnValue(signedInUser);
    });

    function findLink(
      fixture: ComponentFixture<AppComponent>,
      label: string
    ): HTMLAnchorElement | undefined {
      const links = Array.from(
        fixture.nativeElement.querySelectorAll('.app-nav__link')
      ) as HTMLAnchorElement[];
      return links.find((l) => l.textContent?.trim() === label);
    }

    function settle(fixture: ComponentFixture<AppComponent>): void {
      fixture.detectChanges();
      tick(1000);
      fixture.detectChanges();
    }

    it('should not emphasize "Notifications" when there are no unread notifications', fakeAsync(() => {
      notificationsService.getNotifications.and.returnValue(of([]));
      const fixture = TestBed.createComponent(AppComponent);
      settle(fixture);

      const link = findLink(fixture, 'Notifications');
      expect(link).toBeDefined();
      expect(link!.classList.contains('app-nav__link--unread')).toBeFalse();
      discardPeriodicTasks();
    }));

    it('should emphasize the "Notifications" tab when there are unread notifications', fakeAsync(() => {
      notificationsService.getNotifications.and.returnValue(
        of([
          { ...unreadNotification },
          { ...unreadNotification, id: 'n2', isRead: true }
        ])
      );
      const fixture = TestBed.createComponent(AppComponent);
      settle(fixture);

      const link = findLink(fixture, 'Notifications');
      expect(link).toBeDefined();
      expect(link!.classList.contains('app-nav__link--unread')).toBeTrue();
      discardPeriodicTasks();
    }));

    it('should emphasize the "Activity" tab for admin users', fakeAsync(() => {
      authService.getCurrentUser.and.returnValue(adminUser);
      const http = TestBed.inject(HttpTestingController);
      const fixture = TestBed.createComponent(AppComponent);
      fixture.detectChanges();
      tick(1000);

      const reqs = http.match((r) => r.url.includes('/api/admin/activity'));
      expect(reqs.length).toBeGreaterThan(0);
      reqs.forEach((r) => r.flush([{ id: 'a1', isRead: false }]));

      settle(fixture);
      const link = findLink(fixture, 'Activity');
      expect(link).toBeDefined();
      expect(link!.classList.contains('app-nav__link--unread')).toBeTrue();
      discardPeriodicTasks();
    }));

    it('should NOT emphasize the "Notifications" tab when already on that page', fakeAsync(() => {
      notificationsService.getNotifications.and.returnValue(
        of([{ ...unreadNotification, id: 'n-on-page' }])
      );
      const fixture = TestBed.createComponent(AppComponent);
      const router = TestBed.inject(Router);
      Object.defineProperty(router, 'url', { value: '/notifications', configurable: true });
      settle(fixture);

      const link = findLink(fixture, 'Notifications');
      expect(link).toBeDefined();
      expect(link!.classList.contains('app-nav__link--unread')).toBeFalse();
      discardPeriodicTasks();
    }));

    it('should NOT emphasize the "Activity" tab when already on that page (admin)', fakeAsync(() => {
      authService.getCurrentUser.and.returnValue(adminUser);
      const http = TestBed.inject(HttpTestingController);
      const fixture = TestBed.createComponent(AppComponent);
      const router = TestBed.inject(Router);
      Object.defineProperty(router, 'url', { value: '/activity', configurable: true });
      fixture.detectChanges();
      tick(1000);

      http.match((r) => r.url.includes('/api/admin/activity'))
        .forEach((r) => r.flush([{ id: 'a1', isRead: false }]));

      settle(fixture);
      const link = findLink(fixture, 'Activity');
      expect(link).toBeDefined();
      expect(link!.classList.contains('app-nav__link--unread')).toBeFalse();
      discardPeriodicTasks();
    }));
  });
});

/**
 * Pins `document.startViewTransition` to a known state so fade tests do not depend on the
 * browser running Karma. Returns a restore function for afterEach.
 */
function setViewTransitionsSupport(supported: boolean): () => void {
  const descriptor = Object.getOwnPropertyDescriptor(document, 'startViewTransition');
  Object.defineProperty(document, 'startViewTransition', {
    value: supported ? () => ({}) : undefined,
    configurable: true,
    writable: true
  });
  return () => {
    if (descriptor) {
      Object.defineProperty(document, 'startViewTransition', descriptor);
    } else {
      delete (document as unknown as Record<string, unknown>)['startViewTransition'];
    }
  };
}

describe('AppComponent route fade (fallback without view transitions)', () => {
  @Component({ standalone: true, template: '<p>first page</p>' })
  class FirstPageComponent {}

  @Component({ standalone: true, template: '<p>second page</p>' })
  class SecondPageComponent {}

  @Component({ standalone: true, template: '<p>login page</p>' })
  class LoginPageComponent {}

  @Component({ standalone: true, template: '<p>home page</p>' })
  class HomePageComponent {}

  let authService: jasmine.SpyObj<AuthService>;
  let notificationsService: jasmine.SpyObj<NotificationsService>;
  let restoreViewTransitions: () => void;

  beforeEach(async () => {
    restoreViewTransitions = setViewTransitionsSupport(false);
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['clearToken', 'getCurrentUser']);
    authService.getCurrentUser.and.returnValue(null);
    notificationsService = jasmine.createSpyObj<NotificationsService>('NotificationsService', ['getNotifications']);

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideHttpClient(),
        provideRouter([
          { path: 'first', component: FirstPageComponent },
          { path: 'second', component: SecondPageComponent },
          { path: 'login', component: LoginPageComponent },
          { path: 'home', component: HomePageComponent }
        ]),
        { provide: AuthService, useValue: authService },
        { provide: NotificationsService, useValue: notificationsService }
      ]
    }).compileComponents();
  });

  afterEach(() => restoreViewTransitions());

  it('should fade the page out while navigating and fade the new page back in', fakeAsync(() => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const router = TestBed.inject(Router);
    const container = fixture.nativeElement.querySelector('.app-route') as HTMLElement;

    void router.navigateByUrl('/first');
    tick();
    fixture.detectChanges();

    // The page has swapped but the container is still faded out.
    expect(container.textContent).toContain('first page');
    expect(container.classList.contains('route-hidden')).toBeTrue();

    // After the short fade-out finishes the page is revealed again.
    tick(250);
    fixture.detectChanges();
    expect(container.classList.contains('route-hidden')).toBeFalse();

    void router.navigateByUrl('/second');
    tick();
    fixture.detectChanges();

    expect(container.textContent).toContain('second page');
    expect(container.classList.contains('route-hidden')).toBeTrue();

    tick(250);
    fixture.detectChanges();
    expect(container.classList.contains('route-hidden')).toBeFalse();
  }));

  it('should fade when signing in from the login page', fakeAsync(() => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const router = TestBed.inject(Router);
    const container = fixture.nativeElement.querySelector('.app-route') as HTMLElement;

    void router.navigateByUrl('/login');
    tick(250);
    fixture.detectChanges();
    expect(container.classList.contains('route-hidden')).toBeFalse();

    // What LoginComponent does after a successful sign-in: navigate to the role's home page.
    void router.navigateByUrl('/home');
    tick();
    fixture.detectChanges();

    expect(container.textContent).toContain('home page');
    expect(container.classList.contains('route-hidden')).toBeTrue();

    tick(250);
    fixture.detectChanges();
    expect(container.classList.contains('route-hidden')).toBeFalse();
  }));

  it('should fade when signing out to the login page', fakeAsync(() => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const router = TestBed.inject(Router);
    const container = fixture.nativeElement.querySelector('.app-route') as HTMLElement;

    void router.navigateByUrl('/home');
    tick(250);
    fixture.detectChanges();
    expect(container.classList.contains('route-hidden')).toBeFalse();

    // Sign out clears the token and navigates to the login page.
    fixture.componentInstance.signOut();
    tick();
    fixture.detectChanges();

    expect(authService.clearToken).toHaveBeenCalled();
    expect(router.url).toBe('/login');
    expect(container.classList.contains('route-hidden')).toBeTrue();

    tick(250);
    fixture.detectChanges();
    expect(container.classList.contains('route-hidden')).toBeFalse();
    expect(container.textContent).toContain('login page');
  }));
});

describe('AppComponent with native view transitions', () => {
  @Component({ standalone: true, template: '<p>first page</p>' })
  class FirstPageComponent {}

  @Component({ standalone: true, template: '<p>second page</p>' })
  class SecondPageComponent {}

  @Component({ standalone: true, template: '<p>login page</p>' })
  class LoginPageComponent {}

  @Component({ standalone: true, template: '<p>home page</p>' })
  class HomePageComponent {}

  let authService: jasmine.SpyObj<AuthService>;
  let notificationsService: jasmine.SpyObj<NotificationsService>;
  let restoreViewTransitions: () => void;

  beforeEach(async () => {
    restoreViewTransitions = setViewTransitionsSupport(true);
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['clearToken', 'getCurrentUser']);
    authService.getCurrentUser.and.returnValue(null);
    notificationsService = jasmine.createSpyObj<NotificationsService>('NotificationsService', ['getNotifications']);

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideHttpClient(),
        provideRouter([
          { path: 'first', component: FirstPageComponent },
          { path: 'second', component: SecondPageComponent },
          { path: 'login', component: LoginPageComponent },
          { path: 'home', component: HomePageComponent }
        ]),
        { provide: AuthService, useValue: authService },
        { provide: NotificationsService, useValue: notificationsService }
      ]
    }).compileComponents();
  });

  afterEach(() => restoreViewTransitions());

  it('should keep the page visible while navigating (the browser cross-fades instead)', fakeAsync(() => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const router = TestBed.inject(Router);
    const container = fixture.nativeElement.querySelector('.app-route') as HTMLElement;

    void router.navigateByUrl('/first');
    tick(250);
    fixture.detectChanges();

    // The initial fade-in has completed and the manual fade never engaged.
    expect(container.classList.contains('route-hidden')).toBeFalse();

    void router.navigateByUrl('/second');
    tick();
    fixture.detectChanges();

    // With native view transitions the page stays visible so the browser can cross-fade.
    expect(container.textContent).toContain('second page');
    expect(container.classList.contains('route-hidden')).toBeFalse();

    tick(250);
    fixture.detectChanges();
    expect(container.classList.contains('route-hidden')).toBeFalse();
  }));

  it('should cross-fade on both sign in and sign out without hiding the page', fakeAsync(() => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const router = TestBed.inject(Router);
    const container = fixture.nativeElement.querySelector('.app-route') as HTMLElement;

    void router.navigateByUrl('/login');
    tick(250);
    fixture.detectChanges();
    expect(container.classList.contains('route-hidden')).toBeFalse();

    // Sign in: LoginComponent navigates to the role's home page.
    void router.navigateByUrl('/home');
    tick(250);
    fixture.detectChanges();
    expect(container.textContent).toContain('home page');
    expect(container.classList.contains('route-hidden')).toBeFalse();

    // Sign out: the shell navigates back to the login page the same way.
    fixture.componentInstance.signOut();
    tick(250);
    fixture.detectChanges();
    expect(authService.clearToken).toHaveBeenCalled();
    expect(router.url).toBe('/login');
    expect(container.textContent).toContain('login page');
    expect(container.classList.contains('route-hidden')).toBeFalse();
  }));

  it('offers both booking and creation links for the same enhanced account', () => {
    authService.getCurrentUser.and.returnValue({
      id: 'both',
      firstName: 'Jane',
      lastName: 'Doe',
      username: 'jane',
      isClient: true,
      isServiceProvider: true,
      isAdmin: false
    });
    const component = TestBed.createComponent(AppComponent).componentInstance;
    const paths = component.navLinks.map((link) => link.path);

    expect(paths).toContain('/enhanced-home');
    expect(paths).toContain('/appointments');
    expect(paths).toContain('/create-slots');
    expect(component.title).toBe('BAAAM / ENHANCED');
  });
});
