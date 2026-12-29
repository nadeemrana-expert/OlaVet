import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PetOwnerService } from '../../../core/services/pet-owner.service';
import { AuthService } from '../../../core/services/auth.service';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import { PetOwnerWithPets, WalletTransaction } from '../../../core/models';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { AvatarComponent } from '../../../shared/components/avatar/avatar.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent, speciesIcon } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-pet-owner-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MoneyPipe,
    DatePipe,
    RouterLink,
    LoadingSpinnerComponent,
    AvatarComponent,
    EmptyStateComponent,
    IconComponent,
  ],
  template: `
    @if (loading()) {
      <app-loading-spinner message="Loading owner…" />
    } @else if (owner(); as owner) {
      <a routerLink="/pet-owners" class="back-link"><app-icon name="back" [size]="16" /> Back</a>
      <div class="page-header">
        <h1>{{ owner.ownerName }}</h1>
        @if (canEdit()) {
          <a [routerLink]="['edit']" class="btn btn-outline"><app-icon name="edit" /> Edit</a>
        }
      </div>
      <dl class="facts panel">
        <div>
          <dt>Phone</dt>
          <dd>{{ owner.contactNumber || 'Not given' }}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>{{ owner.email }}</dd>
        </div>
        <div>
          <dt>Address</dt>
          <dd>{{ owner.homeAddress || 'Not given' }}</dd>
        </div>
        <!-- The balance is the owner's and admins' only: the API leaves it out for vets. -->
        @if (owner.wallet !== null && owner.wallet !== undefined) {
          <div>
            <dt>Wallet balance</dt>
            <dd>{{ owner.wallet | money }}</dd>
          </div>
        }
      </dl>
      @if (owner.pets.length) {
        <section>
          <h2>Pets</h2>
          <ul class="rows">
            @for (pet of owner.pets; track pet.petId) {
              <li>
                <app-avatar [icon]="icon(pet.species)" [size]="44" />
                <div>
                  <p class="row-title">
                    <a class="pet-chip" [routerLink]="['/pets', pet.petId]">{{ pet.name }}</a>
                  </p>
                  <p class="row-meta">{{ pet.species }}{{ pet.breed ? ', ' + pet.breed : '' }}</p>
                </div>
              </li>
            }
          </ul>
        </section>
      }
      @if (wallet().length) {
        <section>
          <h2>Wallet history</h2>
          <div class="table-card">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>What</th>
                  <th class="num">Amount</th>
                  <th class="num">Balance</th>
                </tr>
              </thead>
              <tbody>
                @for (t of wallet(); track t.walletTransactionId) {
                  <tr>
                    <td>{{ t.createdAt | date: 'MMM d, y, h:mm a' }}</td>
                    <td>{{ t.reference || t.type }}</td>
                    <td class="num" [class.in]="t.amount > 0">
                      {{ t.amount > 0 ? '+' : '' }}{{ t.amount | money }}
                    </td>
                    <td class="num">{{ t.balanceAfter | money }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
    } @else {
      <a routerLink="/pet-owners" class="back-link"><app-icon name="back" [size]="16" /> Back</a>
      <app-empty-state icon="users" title="This owner could not be found" />
    }
  `,
  styles: [
    `
      section {
        margin-top: 2rem;
      }
      h2 {
        margin-bottom: 0.8rem;
      }
      .in {
        color: var(--good);
      }
    `,
  ],
})
export class PetOwnerDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly ownerService = inject(PetOwnerService);
  private readonly auth = inject(AuthService);

  protected readonly icon = speciesIcon;
  protected readonly owner = signal<PetOwnerWithPets | null>(null);
  protected readonly wallet = signal<WalletTransaction[]>([]);
  protected readonly loading = signal(true);
  protected readonly canEdit = computed(() => this.auth.hasPermission(Permissions.PetOwnersUpdate));

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.ownerService.getWithPets(id).subscribe({
      next: (owner) => {
        this.owner.set(owner);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
    // The ledger is the owner's and admins' only (owners don't reach this page). Asking as a vet would get a
    // 404 and an error toast, so don't.
    if (this.auth.hasRole(RoleNames.Admin)) {
      this.ownerService.getWalletTransactions(id).subscribe({
        next: (page) => this.wallet.set(page.items),
        error: () => this.wallet.set([]),
      });
    }
  }
}
