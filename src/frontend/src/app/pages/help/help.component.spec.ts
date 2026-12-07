/**
 * help.component.spec.ts — unit tests for the in-app Help page.
 *
 * Purpose: keeps the /help route in place and checks that each account type only sees its own
 * help sections (BAAAM-178 / BAAAM-191).
 */

import { TestBed } from '@angular/core/testing';

import { authGuard } from '../../core/guards/auth.guard';
import { User } from '../../core/models/user';
import { AuthService } from '../../core/services/auth.service';
import { routes } from '../../app.routes';
import { HelpComponent } from './help.component';

const baseUser: User = {
  id: 'user-id',
  firstName: 'Test',
  lastName: 'User',
  username: 'test',
  isClient: false,
  isServiceProvider: false,
  isAdmin: false
};

describe('HelpComponent', () => {
  let authService: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['getCurrentUser']);

    await TestBed.configureTestingModule({
      imports: [HelpComponent],
      providers: [{ provide: AuthService, useValue: authService }]
    }).compileComponents();
  });

  function render(user: User): HTMLElement {
    authService.getCurrentUser.and.returnValue(user);
    const fixture = TestBed.createComponent(HelpComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function sectionHeadings(root: HTMLElement): string[] {
    return Array.from(root.querySelectorAll('h2')).map((el) => el.textContent?.trim() ?? '');
  }

  it('should render the Help heading and mention the separate manual', () => {
    const root = render({ ...baseUser, isClient: true });

    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Help');
    expect(root.textContent).toContain('The full user manual is provided separately.');
  });

  it('shows only client help to a client', () => {
    const root = render({ ...baseUser, isClient: true });

    expect(sectionHeadings(root)).toEqual(['Booking appointments']);
    expect(root.textContent).toContain('+ New appointment');
  });

  it('shows only provider help to a service provider', () => {
    const root = render({ ...baseUser, isServiceProvider: true });

    expect(sectionHeadings(root)).toEqual(['Offering services']);
    expect(root.textContent).toContain('+ Create slots');
  });

  it('shows client and provider help to an enhanced account, using its tab names', () => {
    const root = render({ ...baseUser, isClient: true, isServiceProvider: true });

    expect(sectionHeadings(root)).toEqual(['Booking appointments', 'Offering services', 'Your account']);
    expect(root.textContent).toContain('Book appointment');
    expect(root.textContent).toContain('Create appointment');
    expect(root.textContent).not.toContain('+ New appointment');
  });

  it('shows only admin help to an admin', () => {
    const root = render({ ...baseUser, isAdmin: true });

    expect(sectionHeadings(root)).toEqual(['Administering BAAAM']);
  });
});

describe('Help route', () => {
  it('registers /help behind authGuard', () => {
    const helpRoute = routes.find((route) => route.path === 'help');

    expect(helpRoute).toBeDefined();
    expect(helpRoute?.canActivate).toEqual([authGuard]);
    expect(helpRoute?.title).toBe('Help · BAAAM Scheduling System');
  });
});
