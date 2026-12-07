/**
 * help.component.ts — the in-app Help page opened by the header Help link.
 *
 * Purpose: shows the signed-in user the main tasks for their account type only. Clients see client
 * help, providers see provider help, enhanced accounts see both, and admins see admin help.
 * The full user manual is provided separately (shared Word document / BAAAM-48).
 */

import { Component, inject } from '@angular/core';

import { isEnhancedUser } from '../../core/routing/home-route';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-help',
  standalone: true,
  templateUrl: './help.component.html',
  styleUrl: './help.component.css'
})
export class HelpComponent {
  private readonly authService = inject(AuthService);

  get isAdmin(): boolean {
    return !!this.authService.getCurrentUser()?.isAdmin;
  }

  get isEnhanced(): boolean {
    return isEnhancedUser(this.authService.getCurrentUser());
  }

  get showProviderHelp(): boolean {
    const user = this.authService.getCurrentUser();
    return !this.isAdmin && !!user?.isServiceProvider;
  }

  get showClientHelp(): boolean {
    return !this.isAdmin && (this.isEnhanced || !this.showProviderHelp);
  }
}
