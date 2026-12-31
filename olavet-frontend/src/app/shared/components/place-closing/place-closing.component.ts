import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { RoleNames } from '../../../core/constants/permissions';
import { AuthService } from '../../../core/services/auth.service';
import { LabService } from '../../../core/services/lab.service';
import { NotificationService } from '../../../core/services/notification.service';
import { StoreService } from '../../../core/services/store.service';
import { plural } from '../../pipes/plural.pipe';
import { ConfirmDialogComponent } from '../confirm-dialog/confirm-dialog.component';

const KINDS = {
  lab: { what: 'lab', list: '/labs', left: 'visit', still: 'booked', no: 'new visits' },
  store: { what: 'pharmacy', list: '/stores', left: 'order', still: 'open', no: 'new orders' },
} as const;

/**
 * Under the title of a lab or a pharmacy: that it is closed, and what this means to the reader. Admins reopen it here,
 * and close it with a button of the page that calls `ask()`.
 */
@Component({
  selector: 'app-place-closing',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ConfirmDialogComponent],
  template: `
    @if (!isActive()) {
      <p class="notice">
        @if (isAdmin) {
          <span>Closed: owners don't find it, and it takes no {{ words().no }}.</span>
          @if (left()) {
            <a [routerLink]="leftLink().path" [queryParams]="leftLink().query"
              >{{ leftText() }} still {{ words().still }}</a
            >
          }
          <button type="button" class="link-button" [disabled]="saving()" (click)="set(true)">
            Reopen it
          </button>
        } @else if (isOwner) {
          <span>{{ name() }} is closed and takes no {{ words().no }}.</span>
          <a [routerLink]="words().list">Find another {{ words().what }}</a>
        } @else {
          <span>
            This {{ words().what }} is closed and takes no {{ words().no }}. Those already paid for
            go ahead.
          </span>
        }
      </p>
    }
    @if (isAdmin) {
      <app-confirm-dialog
        [isOpen]="asking()"
        [title]="'Close ' + name() + '?'"
        [message]="
          'Owners no longer find it, and it takes no ' +
          words().no +
          '. Its people can still sign in. Nothing is removed, and you can reopen it at any time.'
        "
        [confirmText]="'Close the ' + words().what"
        cancelText="Keep it open"
        (confirmed)="set(false)"
        (cancelled)="asking.set(false)"
      >
        @if (left()) {
          <p class="notice warn">
            {{ leftText() }} {{ left() === 1 ? 'is' : 'are' }} still {{ words().still }} and paid
            for. Closing doesn't cancel or refund {{ left() === 1 ? 'it' : 'them' }}.
          </p>
        }
      </app-confirm-dialog>
    }
  `,
  styles: `
    :host > .notice {
      align-items: baseline;
      column-gap: 1.1rem;
      margin-bottom: 1.75rem;
    }
    .link-button {
      font-size: inherit; /* as the link beside it */
    }
  `,
})
export class PlaceClosingComponent {
  private readonly labs = inject(LabService);
  private readonly stores = inject(StoreService);
  private readonly notify = inject(NotificationService);
  private readonly auth = inject(AuthService);

  readonly kind = input.required<keyof typeof KINDS>();
  readonly placeId = input.required<number>();
  readonly name = input.required<string>();
  readonly isActive = input.required<boolean>();
  /** Visits or orders not finished yet; the API tells only admins. */
  readonly left = input<number | null>();
  /** It was closed or reopened: the page should load it again. */
  readonly changed = output();

  protected readonly isAdmin = this.auth.hasRole(RoleNames.Admin);
  protected readonly isOwner = this.auth.hasRole(RoleNames.PetOwner);
  protected readonly asking = signal(false);
  protected readonly saving = signal(false);
  protected readonly words = computed(() => KINDS[this.kind()]);
  protected readonly leftText = computed(() => plural(this.left() ?? 0, this.words().left));
  protected readonly leftLink = computed(() =>
    this.kind() === 'lab'
      ? { path: '/appointments', query: { kind: 'lab', search: this.name() } }
      : { path: '/orders', query: { search: this.name() } },
  );

  ask(): void {
    this.asking.set(true);
  }

  protected set(isActive: boolean): void {
    this.asking.set(false);
    if (this.saving()) return;
    this.saving.set(true);
    const service: { setActive(id: number, isActive: boolean): Observable<unknown> } =
      this.kind() === 'lab' ? this.labs : this.stores;
    service.setActive(this.placeId(), isActive).subscribe({
      next: () => {
        this.saving.set(false);
        this.notify.success(`${this.name()} is ${isActive ? 'open again' : 'closed'}`);
        this.changed.emit();
      },
      error: () => this.saving.set(false), // the error interceptor has said why
    });
  }
}
