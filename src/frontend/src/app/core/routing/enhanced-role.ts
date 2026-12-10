/**
 * enhanced-role.ts — active client/provider lens for dual-capability accounts.
 *
 * Purpose: product model is one role at a time via the header switcher (not a
 * combined home). Both capabilities stay on one JWT; localStorage remembers the
 * active lens. `roleForPath` marks routes that belong to only one lens so a
 * switch can stay on shared tabs (calendar, settings) and only redirects when
 * the current path is role-exclusive.
 */

import { User } from '../models/user';

export type EnhancedRole = 'client' | 'provider';

const STORAGE_PREFIX = 'baaam.enhanced.activeRole';

export function enhancedRoleStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}.${userId}`;
}

export function readEnhancedRole(user: Pick<User, 'id'>): EnhancedRole {
  if (typeof localStorage === 'undefined') return 'client';
  return localStorage.getItem(enhancedRoleStorageKey(user.id)) === 'provider'
    ? 'provider'
    : 'client';
}

export function saveEnhancedRole(user: Pick<User, 'id'>, role: EnhancedRole): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(enhancedRoleStorageKey(user.id), role);
  }
}

/** Returns the exclusive role for a path, or null when the route is shared. */
export function roleForPath(path: string): EnhancedRole | null {
  if (['/home', '/book-appointment'].includes(path)) return 'client';
  if (['/home-provider', '/provider-schedule', '/create-slots'].includes(path)) return 'provider';
  return null;
}

export function homeForRole(role: EnhancedRole): string {
  return role === 'provider' ? '/home-provider' : '/home';
}
