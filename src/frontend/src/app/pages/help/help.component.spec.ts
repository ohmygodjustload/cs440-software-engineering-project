/**
 * help.component.spec.ts — unit tests for the in-app Help placeholder page.
 *
 * Purpose: keeps the /help route in place and checks the placeholder text that the floating Help
 * button opens (BAAAM-178 / BAAAM-191).
 */

import { TestBed } from '@angular/core/testing';

import { authGuard } from '../../core/guards/auth.guard';
import { routes } from '../../app.routes';
import { HelpComponent } from './help.component';

describe('HelpComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HelpComponent]
    }).compileComponents();
  });

  it('should render the Help heading and say the manual is provided separately', () => {
    const fixture = TestBed.createComponent(HelpComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Help');
    expect(root.textContent).toContain('The user manual is provided separately.');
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
