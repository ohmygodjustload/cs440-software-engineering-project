import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import {inject} from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import {AuthService} from '../services/auth.service';

/** Sends the stored JWT as `Authorization: Bearer` on calls to our API so the backend knows who is signed in. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);

const auth = inject(AuthService);
const router = inject(Router);
const token = auth.getToken();

const request = token && !req.headers.has('Authorization')
  ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
  : req;

return next(request).pipe(
  catchError(error => {
    // Sign out only when the rejected request used the current session token.
    // A delayed failure from an older login must not clear a newer session.
    if (
      error instanceof HttpErrorResponse &&
      error.status === 401 &&
      token &&
      auth.getToken() === token &&
      request.headers.get('Authorization') === `Bearer ${token}` &&
      !req.url.startsWith('/api/auth/')
    ) {
      auth.clearToken();
      void router.navigateByUrl('/login');
    }

    return throwError(() => error);
  })
);
};
