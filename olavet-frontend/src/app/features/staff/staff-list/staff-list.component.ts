import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { StaffAccount } from '../../../core/models';
import { NotificationService } from '../../../core/services/notification.service';
import { StaffService } from '../../../core/services/staff.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { StatusComponent } from '../../../shared/components/status/status.component';
import { load } from '../../../shared/load';
import { PluralPipe } from '../../../shared/pipes/plural.pipe';
import { WhenPipe } from '../../../shared/pipes/when.pipe';
import { urlFilters } from '../../../shared/url-filters';
import { STAFF_ROLES, staffName } from '../staff-roles';

interface Row extends StaffAccount {
  name: string;
  what: string;
  /** Where they work. A vet's own name would only be said twice. */
  where: string;
}

/** Who can sign in for a vet, a lab or a pharmacy, and the way to stop or let them (admins only). */
@Component({
  selector: 'app-staff-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ConfirmDialogComponent,
    EmptyStateComponent,
    IconComponent,
    LoadStateComponent,
    SearchBoxComponent,
    StatusComponent,
    PluralPipe,
    WhenPipe,
  ],
  templateUrl: './staff-list.component.html',
  styleUrl: './staff-list.component.scss',
})
export class StaffListComponent {
  private readonly staff = inject(StaffService);
  private readonly notify = inject(NotificationService);

  protected readonly filters = urlFilters({ search: '' });
  /** Every account: there are few, so the search needs no request. */
  protected readonly accounts = load(() =>
    this.staff
      .getAll()
      .pipe(map((all) => all.map(row).sort((a, b) => a.name.localeCompare(b.name)))),
  );
  protected readonly found = computed(() => {
    const term = this.filters.value().search.toLowerCase();
    return this.accounts
      .value()
      ?.filter((a) =>
        [a.name, a.email, a.what, a.entityName].join('\n').toLowerCase().includes(term),
      );
  });

  /** The account to close or to reopen, while the dialog asks. */
  protected readonly chosen = signal<Row | null>(null);
  protected readonly saving = signal(false);
  protected readonly question = computed(() => {
    const { name = '', role, isActive } = this.chosen() ?? {};
    const isVet = role === 'Vet';
    return isActive
      ? {
          title: `Close ${name}'s account?`,
          message: `They are signed out at once and can't sign in until you reopen it.${isVet ? ' Owners can no longer book them.' : ''} Nothing they did is removed.`,
        }
      : {
          title: `Reopen ${name}'s account?`,
          message: `They can sign in again with the password they had.${isVet ? ' Owners can book them again.' : ''}`,
        };
  });

  protected answer(): void {
    const account = this.chosen();
    this.chosen.set(null);
    if (!account) return;
    const { userId, name, isActive } = account;
    this.saving.set(true);
    this.staff.setActive(userId, !isActive).subscribe({
      next: () => {
        this.saving.set(false);
        this.notify.success(isActive ? `${name}'s account is closed` : `${name} can sign in again`);
        this.accounts.reload();
      },
      error: () => this.saving.set(false), // the error interceptor has said why
    });
  }
}

function row(account: StaffAccount): Row {
  const name = staffName(account);
  return {
    ...account,
    name,
    what: STAFF_ROLES.find((role) => role.value === account.role)?.label ?? '',
    where: account.entityName === `Dr. ${name}` ? '' : account.entityName,
  };
}
