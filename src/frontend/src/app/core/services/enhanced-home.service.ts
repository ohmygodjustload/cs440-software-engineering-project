import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Appointment } from '../models/appointment';
import { HomeService } from './home.service';
import { ProviderHomeService } from './home-provider.service';

/**
 * Fetches client and provider appointment lists for the legacy `/enhanced-home`
 * page. Live dual-capability UX uses the header role switcher with `/home` and
 * `/home-provider` instead; this service remains for that route and its tests.
 */
@Injectable({ providedIn: 'root' })
export class EnhancedHomeService {
  private readonly clientHome = inject(HomeService);
  private readonly providerHome = inject(ProviderHomeService);

  clientAppointments(): Observable<Appointment[]> {
    return this.clientHome.loadAppointments();
  }

  providerAppointments(): Observable<Appointment[]> {
    return this.providerHome.bookings();
  }
}
