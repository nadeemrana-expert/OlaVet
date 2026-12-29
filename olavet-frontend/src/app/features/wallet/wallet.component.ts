import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, of, switchMap, tap } from 'rxjs';
import { PetOwnerService } from '../../core/services/pet-owner.service';
import { AuthService } from '../../core/services/auth.service';
import { OwnerPaymentSummary, PagedResult, PetOwner, WalletTransaction } from '../../core/models';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { MoneyPipe } from '../../shared/pipes/money.pipe';

const TYPE_LABELS: Record<WalletTransaction['type'], string> = {
  TopUp: 'Top-up',
  Payment: 'Payment',
  Refund: 'Refund',
};

/** A pet owner's own wallet: the balance, what it was spent on, and every movement. */
@Component({
  selector: 'app-wallet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe, DatePipe, PaginationComponent, LoadingSpinnerComponent, EmptyStateComponent],
  templateUrl: './wallet.component.html',
  styleUrl: './wallet.component.scss',
})
export class WalletComponent {
  private readonly owners = inject(PetOwnerService);
  private readonly ownerId = inject(AuthService).currentUser()?.petOwnerId ?? null;

  protected readonly typeLabels = TYPE_LABELS;
  protected readonly pageSize = 20;
  protected readonly currentPage = signal(1);
  protected readonly loading = signal(true);
  protected readonly loadingLedger = signal(true);
  protected readonly owner = signal<PetOwner | null>(null);
  protected readonly spent = signal<OwnerPaymentSummary | null>(null);
  protected readonly ledger = signal<PagedResult<WalletTransaction> | null>(null);

  constructor() {
    const ownerId = this.ownerId;
    if (ownerId === null) {
      // A PetOwner account always has a profile; this only guards a half-created one.
      this.loading.set(false);
      return;
    }

    forkJoin({
      owner: this.owners.getById(ownerId).pipe(catchError(() => of(null))),
      spent: this.owners.getPaymentSummary(ownerId).pipe(catchError(() => of(null))),
    })
      .pipe(takeUntilDestroyed())
      .subscribe(({ owner, spent }) => {
        this.owner.set(owner);
        this.spent.set(spent);
        this.loading.set(false);
      });

    toObservable(this.currentPage)
      .pipe(
        tap(() => this.loadingLedger.set(true)),
        switchMap((page) =>
          this.owners
            .getWalletTransactions(ownerId, page, this.pageSize)
            .pipe(catchError(() => of(null))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((ledger) => {
        this.ledger.set(ledger);
        this.loadingLedger.set(false);
      });
  }
}
