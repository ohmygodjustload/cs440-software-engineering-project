import {HttpClient, provideHttpClient, withInterceptors} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import { Router } from '@angular/router';

import {AuthService} from '../services/auth.service';
import {authInterceptor} from './auth.interceptor';

describe('authInterceptor', () => {
  let token: string | null;
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  let clearToken: jasmine.Spy;
  let navigateByUrl: jasmine.Spy;

  beforeEach(() => {
    token = null;
    clearToken = jasmine.createSpy('clearToken').and.callFake(() => {
      token = null;
    });

    navigateByUrl = jasmine.createSpy('navigateByUrl')
      .and.returnValue(Promise.resolve(true));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            getToken: () => token,
            clearToken
          }
        },
        {
          provide: Router,
          useValue: { navigateByUrl }
        }
      ]
    });
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('sends the stored JWT as a Bearer token to the API', () => {
    token = 'abc.def.ghi';
    http.get('/api/appointments/mine').subscribe();

    const request = httpTesting.expectOne('/api/appointments/mine');
    expect(request.request.headers.get('Authorization')).toBe('Bearer abc.def.ghi');
    request.flush([]);
  });

  it('sends no Authorization header when signed out', () => {
    http.get('/api/slots').subscribe();

    const request = httpTesting.expectOne('/api/slots');
    expect(request.request.headers.has('Authorization')).toBeFalse();
    request.flush([]);
  });

  it('never sends the token to another origin', () => {
    token = 'abc.def.ghi';
    http.get('https://example.com/api/thing').subscribe();

    const request = httpTesting.expectOne('https://example.com/api/thing');
    expect(request.request.headers.has('Authorization')).toBeFalse();
    request.flush({});
  });

  it('keeps an Authorization header the caller already set', () => {
    token = 'stored';
    http.get('/api/providers/dashboard', {headers: {Authorization: 'Bearer explicit'}}).subscribe();

    const request = httpTesting.expectOne('/api/providers/dashboard');
    expect(request.request.headers.get('Authorization')).toBe('Bearer explicit');
    request.flush({});
  });
  it('clears the session and redirects when the current token is rejected', () => {
    token = 'current-token';

    http.get('/api/appointments/mine').subscribe({
      error: () => undefined
    });

    httpTesting.expectOne('/api/appointments/mine').flush(
      'Account inactive',
      { status: 401, statusText: 'Unauthorized' }
    );

    expect(clearToken).toHaveBeenCalledTimes(1);
    expect(token).toBeNull();
    expect(navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('handles rejected requests that already have an Authorization header', () => {
    token = 'current-token';

    http.get('/api/notifications?mine=true', {
      headers: { Authorization: 'Bearer current-token' }
    }).subscribe({ error: () => undefined });

    httpTesting.expectOne('/api/notifications?mine=true').flush(
      '',
      { status: 401, statusText: 'Unauthorized' }
    );

    expect(clearToken).toHaveBeenCalledTimes(1);
    expect(navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('does not sign out for a normal permissions restriction', () => {
    token = 'current-token';

    http.get('/api/admin/accounts').subscribe({
      error: () => undefined
    });

    httpTesting.expectOne('/api/admin/accounts').flush(
      '',
      { status: 403, statusText: 'Forbidden' }
    );

    expect(clearToken).not.toHaveBeenCalled();
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('does not sign out when the server is unavailable', () => {
    token = 'current-token';

    http.get('/api/appointments/mine').subscribe({
      error: () => undefined
    });

    httpTesting.expectOne('/api/appointments/mine').flush(
      '',
      { status: 503, statusText: 'Service Unavailable' }
    );

    expect(clearToken).not.toHaveBeenCalled();
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('does not clear a newer session after an older request fails', () => {
    token = 'old-token';

    http.get('/api/appointments/mine').subscribe({
      error: () => undefined
    });

    const request = httpTesting.expectOne('/api/appointments/mine');

    token = 'new-token';

    request.flush('', {
      status: 401,
      statusText: 'Unauthorized'
    });

    expect(clearToken).not.toHaveBeenCalled();
    expect(token).toBe('new-token');
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('does not redirect for an unsuccessful login attempt', () => {
    token = 'current-token';

    http.post('/api/auth/login', {}).subscribe({
      error: () => undefined
    });

    httpTesting.expectOne('/api/auth/login').flush(
      'Invalid credentials',
      { status: 401, statusText: 'Unauthorized' }
    );

    expect(clearToken).not.toHaveBeenCalled();
    expect(navigateByUrl).not.toHaveBeenCalled();
  });
});
