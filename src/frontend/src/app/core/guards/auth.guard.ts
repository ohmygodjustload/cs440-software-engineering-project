import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { homeRoute, isEnhancedUser } from '../routing/home-route';
import { homeForRole, readEnhancedRole } from '../routing/enhanced-role';
import { AuthService } from '../services/auth.service';

/** Requires a valid session; otherwise redirects to login with returnUrl. */
export const authGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.isAuthenticated()
    ? true
    : router.createUrlTree(['/login'], {
        queryParams: {
          reason: 'auth',
          returnUrl: state.url
        }
      });
};

/**
 * Restricts admin-only pages (home-admin, requests, review-request, accounts,
 * appointments-admin, confirmation) to signed-in admin accounts. Everyone else
 * is sent back to their own home page.
 */
export const adminGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isAuthenticated()) {
    return router.createUrlTree(['/login'], {
      queryParams: { reason: 'auth' }
    });
  }

  return authService.getCurrentUser()?.isAdmin
    ? true
    : router.createUrlTree([homeRoute(authService.getCurrentUser())]);};

/** Keeps the notification settings page available to clients and providers, not admins. */
export const nonAdminGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isAuthenticated()) {
    return router.createUrlTree(['/login'], {
      queryParams: { reason: 'auth' }
    });
  }

  return authService.getCurrentUser()?.isAdmin
    ? router.createUrlTree(['/home-admin'])
    : true;
};

/**
 * Login/signup only: signed-in visitors are bounced to their role home
 * (enhanced users use the stored lens, not `/enhanced-home`).
 */
export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const user = authService.getCurrentUser();
  const home = user && isEnhancedUser(user)
    ? homeForRole(readEnhancedRole(user))
    : user?.isAdmin
      ? '/home-admin'
      : user?.isServiceProvider
        ? '/home-provider'
        : '/home';
  return authService.isAuthenticated() ? router.createUrlTree([home]) : true;
};
/** Allows the provider workspace only for active, signed-in provider accounts. */
export const providerGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login'], {
      queryParams: { reason: 'auth', returnUrl: state.url }
    });
  }
  const user = auth.getCurrentUser();
  return user?.isServiceProvider && user.isActive !== false
    ? true
    : router.createUrlTree([user?.isAdmin ? '/home-admin' : '/home']);
};

/** Redirects /home to the dashboard belonging to the signed-in account. */
export const homeGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = auth.getCurrentUser();
  if (user && isEnhancedUser(user)) {
    return router.createUrlTree([homeForRole(readEnhancedRole(user))]);
  }
  const destination = homeRoute(user);
  return destination === '/home' ? true: router.createUrlTree([destination]);
};

/**
 * Blocks staying on `/enhanced-home`. Enhanced users (client + provider on one
 * account) are redirected to the home for their header role-switcher lens
 * (`/home` or `/home-provider`). Everyone else goes to `homeRoute`. The live UX
 * is one role at a time — not a combined dashboard on this path.
 */
export const enhancedGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = auth.getCurrentUser();
  if (user && isEnhancedUser(user)) {
    return router.createUrlTree([homeForRole(readEnhancedRole(user))]);
  }
  return router.createUrlTree([homeRoute(user)]);
};
