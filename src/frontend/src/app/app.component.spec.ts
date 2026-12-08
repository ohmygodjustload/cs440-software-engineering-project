/**
 * app.component.spec.ts — unit tests for AppComponent, the application shell.
 *
 * Purpose: guards the parts of the shell the rest of the team depends on — the application name in
 * the top bar, one navigation link per destination (in order), the router outlet that pages are
 * rendered into, the unread-notification emphasis on the Notifications/Activity tab, the route
 * fade behavior, and the enhanced-account navigation. Adding a destination to the menu means
 * updating this test as well.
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

  it('renders the role switcher only for an enhanced account', () => {
    authService.getCurrentUser.and.returnValue({
      id: 'enhanced-user',
      firstName: 'Jamie',
      lastName: 'Lee',
      username: 'jamie',
      isClient: true,
      isServiceProvider: true,
      isAdmin: false
    });
    localStorage.removeItem('baaam.enhanced.activeRole.enhanced-user');
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const options = Array.from(
      fixture.nativeElement.querySelectorAll('.role-switcher__option')
    ) as HTMLButtonElement[];
    const labels = Array.from(
      fixture.nativeElement.querySelectorAll('.app-nav__link')
    ).map((link) => (link as HTMLElement).textContent?.trim());

    expect(options.map(option => option.textContent?.trim())).toEqual(['Client', 'Provider']);
    expect(options[0].getAttribute('aria-pressed')).toBe('true');
    expect(fixture.nativeElement.querySelector('.app-header--enhanced')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.app-header--client')).not.toBeNull();
    expect(labels).toContain('Appointments');
    expect(labels).not.toContain('Book appointment');
    expect(labels).not.toContain('Create appointment');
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

  it('scopes enhanced navigation to the selected role and persists role switches', () => {
    authService.getCurrentUser.and.returnValue({
      id: 'both',
      firstName: 'Jane',
      lastName: 'Doe',
      username: 'jane',
      isClient: true,
      isServiceProvider: true,
      isAdmin: false
    });
    localStorage.removeItem('baaam.enhanced.activeRole.both');
    const component = TestBed.createComponent(AppComponent).componentInstance;
    const router = TestBed.inject(Router);
    Object.defineProperty(router, 'url', { configurable: true, get: () => '/home' });
    spyOn(router, 'navigateByUrl').and.resolveTo(true);

    expect(component.navLinks.map((link) => link.path)).toContain('/appointments');
    expect(component.navLinks.map((link) => link.path)).not.toContain('/book-appointment');
    expect(component.navLinks.map((link) => link.path)).not.toContain('/create-slots');

    component.switchEnhancedRole('provider');

    const providerPaths = component.navLinks.map((link) => link.path);
    expect(providerPaths).toContain('/home-provider');
    expect(providerPaths).toContain('/appointments');
    expect(providerPaths).not.toContain('/create-slots');
    expect(providerPaths).not.toContain('/book-appointment');
    expect(localStorage.getItem('baaam.enhanced.activeRole.both')).toBe('provider');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/home-provider');
    expect(component.title).toBe('BAAAM / ENHANCED');
  });

  it('stays on a shared tab when switching enhanced roles', () => {
    authService.getCurrentUser.and.returnValue({
      id: 'both',
      firstName: 'Jane',
      lastName: 'Doe',
      username: 'jane',
      isClient: true,
      isServiceProvider: true,
      isAdmin: false
    });
    localStorage.setItem('baaam.enhanced.activeRole.both', 'client');
    const component = TestBed.createComponent(AppComponent).componentInstance;
    const router = TestBed.inject(Router);
    Object.defineProperty(router, 'url', { configurable: true, get: () => '/calendar' });
    spyOn(router, 'navigateByUrl').and.resolveTo(true);

    component.switchEnhancedRole('provider');

    expect(localStorage.getItem('baaam.enhanced.activeRole.both')).toBe('provider');
    expect(component.activeEnhancedRole).toBe('provider');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
  describe('help button', () => {
    const baseUser = {
      id: 'user-id',
      firstName: 'Jane',
      lastName: 'Porter',
      username: 'JanePorter123',
      isClient: true,
      isServiceProvider: false,
      isAdmin: false
    };

    it('should not render the help button when signed out', () => {
      authService.getCurrentUser.and.returnValue(null);
      const fixture = TestBed.createComponent(AppComponent);
      fixture.detectChanges();

      const helpLink = fixture.nativeElement.querySelector('.app-account__help');

      expect(helpLink).toBeNull();
    });

    it('should render the help button with icon, label, and new-tab PDF link for signed-in users', () => {
      authService.getCurrentUser.and.returnValue(baseUser);
      const fixture = TestBed.createComponent(AppComponent);
      fixture.detectChanges();

      const helpLink = fixture.nativeElement.querySelector(
        '.app-account__help'
      ) as HTMLAnchorElement | null;

      expect(helpLink).not.toBeNull();
      expect(helpLink?.querySelector('svg.app-account__help-icon')).not.toBeNull();
      expect(helpLink?.textContent).toContain('Help');
      expect(helpLink?.getAttribute('aria-label')).toBe('Open help documentation');
      expect(helpLink?.getAttribute('href')).toContain('docs/BAAAM-UserManual.pdf');
      expect(helpLink?.getAttribute('target')).toBe('_blank');
      expect(helpLink?.getAttribute('rel')).toBe('noopener noreferrer');
    });

    it('should render the help button for service providers and admins as well', () => {
      for (const roleOverrides of [
        { isClient: false, isServiceProvider: true, isAdmin: false },
        { isClient: false, isServiceProvider: false, isAdmin: true }
      ]) {
        authService.getCurrentUser.and.returnValue({ ...baseUser, ...roleOverrides });
        const fixture = TestBed.createComponent(AppComponent);
        fixture.detectChanges();

        const helpLink = fixture.nativeElement.querySelector('.app-account__help');
        expect(helpLink).not.toBeNull();
      }
    });
  });


});
