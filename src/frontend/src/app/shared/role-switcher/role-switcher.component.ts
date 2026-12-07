import { Component, EventEmitter, Input, Output } from '@angular/core';
import { EnhancedRole } from '../../core/routing/enhanced-role';

@Component({
  selector: 'app-role-switcher',
  standalone: true,
  templateUrl: './role-switcher.component.html',
  styleUrl: './role-switcher.component.css'
})
export class RoleSwitcherComponent {
  @Input({ required: true }) activeRole!: EnhancedRole;
  @Output() readonly roleChange = new EventEmitter<EnhancedRole>();

  select(role: EnhancedRole): void {
    if (role !== this.activeRole) this.roleChange.emit(role);
  }
}
