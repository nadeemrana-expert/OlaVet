import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { throwError } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { PetOwnerService } from '../../core/services/pet-owner.service';
import { LoadStateComponent } from '../../shared/components/load-state/load-state.component';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';
import { WalletRowsComponent } from '../../shared/components/wallet-rows/wallet-rows.component';
import { load } from '../../shared/load';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { urlFilters } from '../../shared/url-filters';

/** Every owner's account has a profile; this only guards a half-created one. */
const noProfile = throwError(() => new Error('This account has no owner profile'));

/** An owner's wallet: what is in it, how to add to it, and every movement. */
@Component({
  selector: 'app-wallet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LoadStateComponent, MoneyPipe, PaginationComponent, WalletRowsComponent],
  template: `
    <div class="page-header"><h1>Wallet</h1></div>
    @if (owner.value(); as owner) {
      <p>
        Balance <strong class="balance">{{ owner.wallet ?? 0 | money }}</strong>
      </p>
      <p class="hint">
        To add money, pay in cash at reception or by bank transfer, and the clinic puts it in your
        wallet.
      </p>
      <section class="lines">
        <h2>Money in and out</h2>
        @if (lines.value(); as page) {
          @if (page.items.length) {
            <app-wallet-rows [class.stale]="lines.loading()" [lines]="page.items" />
            <app-pagination [page]="page" (pageChange)="filters.set({ page: $event })" />
          } @else {
            <p class="empty-line">Nothing yet. What you add, pay and get back appears here.</p>
          }
        } @else {
          <app-load-state [of]="lines" what="Your payments" />
        }
      </section>
    } @else {
      <app-load-state [of]="owner" what="Your wallet" />
    }
  `,
  styles: [
    `
      .balance {
        display: block;
        margin-bottom: 0.4rem;
        font-size: var(--text-figure);
        font-weight: 650;
        letter-spacing: -0.015em;
        line-height: 1.25;
      }
      .lines {
        max-width: 56rem;
        margin-top: 2.5rem;
      }
      h2 {
        margin-bottom: 0.6rem;
      }
    `,
  ],
})
export class WalletComponent {
  private readonly owners = inject(PetOwnerService);
  private readonly ownerId = inject(AuthService).currentUser()?.petOwnerId;

  protected readonly filters = urlFilters({ page: 1 });
  protected readonly owner = load(() =>
    this.ownerId ? this.owners.getById(this.ownerId) : noProfile,
  );
  protected readonly lines = load(
    () => this.filters.value().page,
    (page) => (this.ownerId ? this.owners.getWalletTransactions(this.ownerId, page) : noProfile),
  );
}
