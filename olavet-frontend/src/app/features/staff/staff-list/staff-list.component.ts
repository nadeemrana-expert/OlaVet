import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { StaffService } from '../../../core/services/staff.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ROLE_LABELS } from '../../../core/constants/permissions';
import { StaffAccount } from '../../../core/models';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';

/** The accounts of vets, lab technicians and pharmacy managers (admins only). */
@Component({
  selector: 'app-staff-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    RouterLink,
    ConfirmDialogComponent,
    EmptyStateComponent,
    LoadingSpinnerComponent,
    SearchBoxComponent,
    IconComponent,
  ],
  template: `
    <div class="page-header">
      <div>
        <h1>Staff Accounts</h1>
        <p class="subtitle">Who can sign in for a vet, lab or pharmacy</p>
      </div>
      <a routerLink="new" class="btn btn-primary"><app-icon name="plus" /> Add account</a>
    </div>
    <div class="toolbar">
      <app-search-box
        placeholder="Search by name, email or workplace…"
        (searchChange)="search.set($event)"
      />
    </div>
    @if (loading()) {
      <app-loading-spinner message="Loading accounts…" />
    } @else if (visible().length === 0) {
      <app-empty-state icon="staff" title="No staff accounts found" />
    } @else {
      <div class="table stack">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Works at</th>
              <th>Last sign-in</th>
              <th>Status</th>
              <th><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            @for (a of visible(); track a.userId) {
              <tr>
                <td>{{ a.firstName }} {{ a.lastName }}</td>
                <td data-label="Email">{{ a.email }}</td>
                <td data-label="Role">{{ roleLabels[a.role] }}</td>
                <td data-label="Works at">{{ a.role === 'Vet' ? '—' : a.entityName }}</td>
                <td data-label="Last sign-in">
                  {{ a.lastLoginDate ? (a.lastLoginDate | date: 'd MMM y, h:mm a') : 'Never' }}
                </td>
                <td data-label="Status">
                  <span [class]="a.isActive ? 'badge badge-success' : 'badge badge-default'">
                    {{ a.isActive ? 'Active' : 'Deactivated' }}
                  </span>
                  @if (!a.isActive && a.upcomingVisits) {
                    <a
                      class="visits"
                      routerLink="/appointments"
                      [queryParams]="{ vetId: a.entityId }"
                    >
                      {{ visits(a.upcomingVisits) }} still booked
                    </a>
                  }
                </td>
                <td>
                  <button
                    type="button"
                    class="btn-sm"
                    [disabled]="saving()"
                    [attr.aria-label]="
                      (a.isActive ? 'Deactivate ' : 'Reactivate ') + a.firstName + ' ' + a.lastName
                    "
                    (click)="a.isActive ? pending.set(a) : setActive(a, true)"
                  >
                    {{ a.isActive ? 'Deactivate' : 'Reactivate' }}
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }

    <app-confirm-dialog
      [isOpen]="pending() !== null"
      title="Deactivate account"
      [message]="deactivateMessage()"
      confirmText="Deactivate"
      (confirmed)="deactivate()"
      (cancelled)="pending.set(null)"
    />
  `,
  styles: [
    `
      .visits {
        display: block;
        font-size: var(--text-m);
      }
    `,
  ],
})
export class StaffListComponent implements OnInit {
  private readonly staff = inject(StaffService);
  private readonly notify = inject(NotificationService);

  protected readonly roleLabels = ROLE_LABELS;
  private readonly accounts = signal<StaffAccount[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly search = signal('');
  protected readonly pending = signal<StaffAccount | null>(null);

  /** Every account is loaded (there are few), so this searches them all. */
  protected readonly visible = computed(() => {
    const term = this.search().trim().toLowerCase();
    return this.accounts().filter((a) =>
      `${a.firstName} ${a.lastName} ${a.email} ${a.entityName} ${ROLE_LABELS[a.role]}`
        .toLowerCase()
        .includes(term),
    );
  });

  protected readonly deactivateMessage = computed(() => {
    const a = this.pending();
    if (!a) return '';
    const name = `${a.firstName} ${a.lastName}`;
    // The part that needs acting on comes first.
    const paid = a.upcomingVisits
      ? [
          `${this.visits(a.upcomingVisits)} with ${name} ${a.upcomingVisits === 1 ? 'is' : 'are'} booked and paid for, and will NOT be cancelled or refunded by this. Afterwards, open them from this list to cancel and refund each one.`,
        ]
      : [];
    const signIn = `${name} will be signed out and can't sign in until you reactivate the account.${a.role === 'Vet' ? ' Owners can no longer book them.' : ''} Nothing they did is removed.`;
    return [...paid, signIn].join('\n\n');
  });

  protected visits(count: number): string {
    return count === 1 ? '1 visit' : `${count} visits`;
  }

  ngOnInit(): void {
    this.staff.getAll().subscribe({
      next: (accounts) => {
        this.accounts.set(accounts);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected deactivate(): void {
    const account = this.pending();
    this.pending.set(null);
    if (account) this.setActive(account, false);
  }

  protected setActive(account: StaffAccount, isActive: boolean): void {
    this.saving.set(true);
    this.staff.setActive(account.userId, isActive).subscribe({
      next: (saved) => {
        this.accounts.update((all) => all.map((a) => (a.userId === saved.userId ? saved : a)));
        this.saving.set(false);
        this.notify.success(
          `${account.firstName} ${account.lastName} ${isActive ? 'can sign in again' : 'deactivated'}`,
        );
      },
      error: () => this.saving.set(false),
    });
  }
}
