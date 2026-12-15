/**
 * auth.ts — request/response shapes for `/api/auth`.
 *
 * Purpose: shared contracts for login, registration, and the JWT payload the
 * frontend stores after a successful sign-in or session refresh.
 */

import { User } from './user';

/** Credentials submitted at login. */
export interface LoginRequest {
  /** Unique login name. */
  username: string;
  /** Plaintext password (never stored or logged). */
  password: string;
}

/** Payload for registering a normal client account. */
export interface RegisterUserRequest {
  /** Given name, e.g. `Jane`. */
  firstName: string;
  /** Family name, e.g. `Porter`. */
  lastName: string;
  /** Unique login name. */
  username: string;
  /** Contact email when known. */
  email?: string | null;
  /** Contact phone when known. */
  phone?: string | null;
  /** Plaintext password (min 8 chars on the backend). */
  password: string;
}

/** Service category for a provider application. */
export type ServiceType = 'Medical' | 'Beauty' | 'Fitness';

/** Optional credential details for one service category. */
export interface ServiceCredentialRequest {
  /** Free-form qualification text (max 500 chars on the backend). */
  info?: string | null;
}

/** Payload for registering a service provider (adds service types and credentials). */
export interface RegisterProviderRequest extends RegisterUserRequest {
  /** Service categories the provider offers. */
  serviceTypes: ServiceType[];
  /** Medical qualifications, when Medical is selected. */
  medicalCredentials?: ServiceCredentialRequest | null;
  /** Beauty qualifications, when Beauty is selected. */
  beautyCredentials?: ServiceCredentialRequest | null;
  /** Fitness qualifications, when Fitness is selected. */
  fitnessCredentials?: ServiceCredentialRequest | null;
}

/** Successful authentication response: JWT, expiry, and public user payload. */
export interface AuthResponse {
  /** JWT bearer token. */
  token: string;
  /** UTC instant at which the token expires (ISO-8601 string). */
  expiresAt: string;
  /** Public user profile (password never included). */
  user: User;
}

/** Response returned after registration: optional token/expiry, the created user, and whether approval is required. */
export interface RegisterResponse {
  /** JWT bearer token (null when the account requires approval before signing in). */
  token?: string | null;
  /** UTC token expiry (null when the account requires approval before signing in). */
  expiresAt?: string | null;
  /** Public user profile that was created. */
  user: User;
  /** True when the account must be approved by an admin before it can sign in. */
  requiresApproval: boolean;
}
