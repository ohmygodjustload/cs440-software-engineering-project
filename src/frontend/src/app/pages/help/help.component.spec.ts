/**
 * help.component.spec.ts — unit tests for the in-app Help page.
 *
 * Purpose: keeps the /help route and the short per-role content in place for
 * the header Help link (BAAAM-178 / BAAAM-191).
 */

import { ComponentFixture, TestBed } from '@angular/core/testing';

import { authGuard } from '../../core/guards/auth.guard';
import { routes } from '../../app.routes';
import { HelpComponent } from './help.component';

describe('HelpComponent', () => {
  let fixture: ComponentFixture<HelpComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HelpComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(HelpComponent);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render a Help heading and one section per role', () => {
    const root = fixture.nativeElement as HTMLElement;
    const heading = root.querySelector('h1');
    const sectionHeadings = Array.from(root.querySelectorAll('h2')).map(
      (el) => el.textContent?.trim()
    );

    expect(heading?.textContent?.trim()).toBe('Help');
    expect(sectionHeadings).toEqual([
      'Clients',
      'Service providers',
      'Administrators'
    ]);
  });

  it('should say the full manual is provided separately', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('The full user manual is provided separately.');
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
