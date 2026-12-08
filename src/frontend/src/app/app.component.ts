/**
 * app.component.ts — AppComponent, the application shell.
 *
 * Purpose: provides the frame that every page is rendered inside: the top bar with the application
 * name, the navigation links, and the router outlet. Because it wraps all routes, it is also where
 * a global header, footer, or loading bar would go.
 *
 */

import { HttpClient } from '@angular/common/http';
import { Component, HostBinding, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  NavigationStart,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet
} from '@angular/router';
import {
  EMPTY,
  Observable,
  catchError,
  distinctUntilChanged,
  filter,
  map,
  merge,
  startWith,
  switchMap,
  tap,
  timer
} from 'rxjs';
import { isEnhancedUser } from './core/routing/home-route';
import { User } from './core/models/user';
import { AuthService } from './core/services/auth.service';
import { ToastService } from './core/services/toast.service';
import { NotificationPopupComponent } from './shared/notification-popup/notification-popup.component';
import { NotificationsService } from './core/services/notifications.service';
import { RoleSwitcherComponent } from './shared/role-switcher/role-switcher.component';
import {
  EnhancedRole,
  homeForRole,
  readEnhancedRole,
  roleForPath,
  saveEnhancedRole
} from './core/routing/enhanced-role';

/** A destination shown in the main navigation. */
interface NavLink {
  readonly label: string;
  readonly path: string;
}

/** Minimal shape needed from either the per-user feed or the admin activity feed. */
type UnreadItem = { id: string; isRead: boolean };

const CLIENT_NAV: readonly NavLink[] = [
  { label: 'Home', path: '/home' },
  { label: 'Calendar', path: '/calendar' },
  { label: 'Appointments', path: '/appointments' },
  { label: 'Notifications', path: '/notifications' },
  { label: 'Statistics', path: '/statistics' },
  { label: 'Settings', path: '/settings' }
];
const ADMIN_NAV: readonly NavLink[] = [
  { label: 'Home', path: '/home-admin' },
  { label: 'Requests', path: '/requests' },
  { label: 'Accounts', path: '/accounts' },
  { label: 'Appointments', path: '/appointments-admin' },
  { label: 'Activity', path: '/activity' },
  { label: 'Report', path: '/report' }
];
const PROVIDER_NAV: readonly NavLink[] = [
  { label: 'Home', path: '/home-provider' },
  { label: 'Calendar', path: '/calendar' },
  { label: 'Appointments', path: '/appointments' },
  { label: 'Notifications', path: '/notifications' },
  { label: 'Statistics', path: '/statistics' },
  { label: 'Settings', path: '/settings' }
];

const ENHANCED_CLIENT_NAV: readonly NavLink[] = [
  { label: 'Home', path: '/home' },
  { label: 'Calendar', path: '/calendar' },
  { label: 'Appointments', path: '/appointments' },
  { label: 'Notifications', path: '/notifications' },
  { label: 'Statistics', path: '/statistics' },
  { label: 'Settings', path: '/settings' }
];
const ENHANCED_PROVIDER_NAV: readonly NavLink[] = [
  { label: 'Home', path: '/home-provider' },
  { label: 'Calendar', path: '/calendar' },
  { label: 'Appointments', path: '/appointments' },
  { label: 'Notifications', path: '/notifications' },
  { label: 'Statistics', path: '/statistics' },
  { label: 'Settings', path: '/settings' }
];

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    NotificationPopupComponent,
    RoleSwitcherComponent
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  private readonly http = inject(HttpClient);
  private readonly toastService = inject(ToastService);
  private readonly notificationsService = inject(NotificationsService);
  private readonly seenNotificationIds = new Set<string>();
  private suppressNextNotificationToast = true;
  private enhancedRoleUserId: string | null = null;
  private selectedEnhancedRole: EnhancedRole = 'client';
  private pendingEnhancedRole: EnhancedRole | null = null;

  /** The most recently polled notification state for the signed-in user. */
  private notifications: ReadonlyArray<UnreadItem> = [];

  /** Whether the routed page (and header) are visible. It starts hidden so opening the site fades
   * in, and it toggles around navigations only in browsers without the View Transitions API —
   * capable browsers cross-fade pages natively (see app.config.ts) and skip the manual fade.
   */
  routeVisible = false;

  /** Fade-out duration in milliseconds. Kept short so navigation never feels slowed down. */
  private readonly routeFadeMs = 180;

  /** Identifies the in-flight navigation so a stale timer cannot re-show a page mid-navigation. */
  private routeFadeToken = 0;

  /** Timestamp of the current navigation's NavigationStart, used to finish the fade-out. */
  private routeFadeStartedAt = 0;

  /** Pending reveal timer; replaced whenever a new navigation begins. */
  private routeRevealTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly authService: AuthService,
    private readonly router: Router
  ) {
    // Guard redirects and lazy loading both surface as router events, so the shell listens to the
    // router instead of individual links to know when a page swap is happening.
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.beginRouteFade();
      } else if (
        event instanceof NavigationEnd ||
        event instanceof NavigationCancel ||
        event instanceof NavigationError ||
        event instanceof NavigationSkipped
      ) {
        this.pendingEnhancedRole = null;
        this.endRouteFade();
      }
    });

    // Poll while signed in so notifications created by another account are shown without
    // requiring a refresh. The first response establishes the baseline and is not replayed.
    // Besides the 5-second timer, every completed navigation triggers an immediate re-fetch, so
    // the unread border clears right after the user marks items as read and leaves the page.
    const navigationEnd$ = this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd)
    );

    navigationEnd$.pipe(
      map(() => this.authService.getCurrentUser()),
      startWith(this.authService.getCurrentUser()),
      map((user) => user?.id ?? null),
      distinctUntilChanged(),
      switchMap((userId) => {
        this.seenNotificationIds.clear();
        this.suppressNextNotificationToast = true;
        // Drop the previous account's list so its unread items cannot keep the border lit.
        this.notifications = [];
        if (!userId) return EMPTY;
        return merge(timer(0, 5000), navigationEnd$).pipe(
          switchMap(() => this.fetchUnreadSource(userId)),
          tap((items) => this.handlePolledNotifications(items))
        );
      }),
      takeUntilDestroyed()
    ).subscribe();
  }

  /**
   * Admins read the same feed as the Activity page, so the red border matches what that page
   * shows as unread. Everyone else uses their own notification history.
   */
  private fetchUnreadSource(userId: string): Observable<ReadonlyArray<UnreadItem>> {
    const source$: Observable<ReadonlyArray<UnreadItem>> = this.authService.getCurrentUser()?.isAdmin
      ? this.http.get<UnreadItem[]>('/api/admin/activity')
      : this.notificationsService.getNotifications(userId);
    // A failed request skips this tick instead of ending the polling stream.
    return source$.pipe(catchError(() => EMPTY));
  }

  private handlePolledNotifications(items: ReadonlyArray<UnreadItem> | null): void {
    this.notifications = items ?? [];
    for (const item of this.notifications) {
      if (!item.isRead && this.seenNotificationIds.has(item.id) === false) {
        this.seenNotificationIds.add(item.id);
      }
    }
  }

  /** Whether there are any unread notifications for the signed-in user. */
  get hasUnreadNotifications(): boolean {
    return this.notifications.some((item) => !item.isRead);
  }

  /** Current route path without query params or hash, used to suppress the unread
   *  emphasis when the user is already on the Notifications / Activity page. */
  get currentPath(): string {
    return this.router.url.split(/[?#]/)[0];
  }

  get title(): string {
    if (isEnhancedUser(this.signedInUser)) return 'BAAAM / ENHANCED';
    return this.signedInUser?.isServiceProvider && !this.signedInUser?.isAdmin
      ? 'BAAAM / PROVIDER'
      : 'BAAAM Scheduling System';
  }

  get showsRoleSwitcher(): boolean {
    return isEnhancedUser(this.signedInUser);
  }

  /** Continuous role wash on the shell so header and page share one surface (no hairline seam). */
  @HostBinding('class.app-shell--client')
  get hostShellClient(): boolean {
    return this.showsRoleSwitcher && this.activeEnhancedRole === 'client';
  }

  @HostBinding('class.app-shell--provider')
  get hostShellProvider(): boolean {
    return this.showsRoleSwitcher && this.activeEnhancedRole === 'provider';
  }

  get activeEnhancedRole(): EnhancedRole {
    const user = this.signedInUser;
    if (!user || !isEnhancedUser(user)) {
      return user?.isServiceProvider && !user.isAdmin ? 'provider' : 'client';
    }

    if (this.enhancedRoleUserId !== user.id) {
      this.enhancedRoleUserId = user.id;
      this.selectedEnhancedRole = readEnhancedRole(user);
    }

    const routeRole = this.pendingEnhancedRole ? null : roleForPath(this.currentPath);
    if (routeRole && routeRole !== this.selectedEnhancedRole) {
      this.selectedEnhancedRole = routeRole;
      saveEnhancedRole(user, routeRole);
    }
    return this.selectedEnhancedRole;
  }

  /** Role-aware navigation: the admin, provider, and client menus differ per app.routes.ts. */
  get navLinks(): readonly NavLink[] {
    const user = this.signedInUser;

    if (user?.isAdmin) {
      return ADMIN_NAV;
    }

    if (isEnhancedUser(user)) {
      return this.activeEnhancedRole === 'provider'
        ? ENHANCED_PROVIDER_NAV
        : ENHANCED_CLIENT_NAV;
    }

    if (user?.isServiceProvider) {
      return PROVIDER_NAV;
    }

    return CLIENT_NAV;
  }

  switchEnhancedRole(role: EnhancedRole): void {
    const user = this.signedInUser;
    if (!user || !isEnhancedUser(user) || role === this.activeEnhancedRole) return;

    this.selectedEnhancedRole = role;
    this.pendingEnhancedRole = role;
    this.enhancedRoleUserId = user.id;
    saveEnhancedRole(user, role);

    // Only leave when this page belongs to the other role (home / book / create-slots).
    const pathRole = roleForPath(this.currentPath);
    if (pathRole !== null && pathRole !== role) {
      void this.router.navigateByUrl(homeForRole(role));
      return;
    }

    // Shared tabs (calendar, appointments, …): stay put; shell + page read the new role.
    this.pendingEnhancedRole = null;
  }

  get usesFullPageLayout(): boolean {
    return ['/login', '/signup', '/signup/user', '/signup/provider'].includes(
      this.router.url.split(/[?#]/)[0]
    );
  }

  get signedInUser(): User | null {
    return this.authService.getCurrentUser();
  }

  get accountDisplayName(): string {
    const user = this.signedInUser;
    if (!user) {
      return '';
    }

    const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();
    return fullName || user.username;
  }

  get accountInitials(): string {
    const user = this.signedInUser;
    if (!user) {
      return '';
    }

    const first = user.firstName?.trim().charAt(0) ?? '';
    const last = user.lastName?.trim().charAt(0) ?? '';
    const initials = `${first}${last}`.trim();
    return (initials || user.username.slice(0, 2)).toUpperCase();
  }

  signOut(): void {
    this.authService.clearToken();
    // Clear any stale popups, then confirm the sign-out so the user sees
    // the matching "You're Logged Out!" popup on the login page.
    this.toastService.clear();
    this.toastService.showLoggedOut();
    void this.router.navigateByUrl('/login');
  }

  /**
   * Starts the fade-out as soon as a navigation begins (covers guards and redirects too).
   *
   * Browsers with the View Transitions API cross-fade the pages natively; fading the shell on top
   * of that would stack two transitions, so the manual fade is only used as a fallback there.
   */
  private beginRouteFade(): void {
    if (typeof document.startViewTransition === 'function') {
      return;
    }

    this.routeFadeToken += 1;
    this.routeFadeStartedAt = Date.now();
    this.routeVisible = false;

    if (this.routeRevealTimer !== null) {
      clearTimeout(this.routeRevealTimer);
      this.routeRevealTimer = null;
    }
  }

  /**
   * Reveals the page once the fade-out has finished (this also performs the initial fade-in on
   * first load, since routeVisible starts hidden). Waiting out the remaining fade time keeps the
   * content swap invisible instead of flashing the new page mid-fade; a one-frame buffer
   * guarantees the fade-out completes first.
   */
  private endRouteFade(): void {
    const token = this.routeFadeToken;
    const elapsedMs = Date.now() - this.routeFadeStartedAt;
    const remainingMs = Math.max(0, this.routeFadeMs - elapsedMs);

    if (this.routeRevealTimer !== null) {
      clearTimeout(this.routeRevealTimer);
    }

    this.routeRevealTimer = setTimeout(() => {
      this.routeRevealTimer = null;
      if (this.routeFadeToken === token) {
        this.routeVisible = true;
      }
    }, remainingMs + 16);
  }
}
