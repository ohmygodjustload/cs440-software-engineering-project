/**
 * help.component.ts — the in-app Help page opened by the header Help link.
 *
 * Purpose: gives each role a short summary of what they can do in the system.
 * The full user manual is provided separately (shared Word document / BAAAM-48).
 */

import { Component } from '@angular/core';

@Component({
  selector: 'app-help',
  standalone: true,
  templateUrl: './help.component.html',
  styleUrl: './help.component.css'
})
export class HelpComponent {}
