/**
 * home-route.ts — canonical landing path for a signed-in account.
 *
 * Purpose: maps account flags to the first dashboard after login. Dual-capability
 * (enhanced) users are keyed to `/enhanced-home` here only so routing can hand off
 * to `enhancedGuard` / `homeGuard`, which send them to the header role-switcher
 * home (`/home` or `/home-provider`). The product UX never keeps them on a
 * combined client+provider home.
 */

import { User } from '../models/user';

/** Enhanced accounts have both capabilities on the same signed-in user. */
export function isEnhancedUser(user: User | null | undefined): boolean {
  return !!user && user.isActive !== false && !user.isAdmin && user.isClient && user.isServiceProvider;
}

export function homeRoute(user: User | null | undefined): string {
  if (user?.isAdmin) return '/home-admin';
  if (isEnhancedUser(user)) return '/enhanced-home';
  if (user?.isServiceProvider && user.isActive !== false) return '/home-provider';
  return '/home';
}
