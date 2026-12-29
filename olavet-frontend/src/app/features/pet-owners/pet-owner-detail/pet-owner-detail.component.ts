import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PetOwnerService } from '../../../core/services/pet-owner.service';
import { AuthService } from '../../../core/services/auth.service';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import { PetOwnerWithPets, WalletTransaction } from '../../../core/models';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';

@Component({
  selector: 'app-pet-owner-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, DatePipe, RouterLink, LoadingSpinnerComponent],
  template: `
    @if (loading()) {
      <app-loading-spinner message="Loading owner…" />
    } @else if (owner(); as owner) {
      <a routerLink="/pet-owners" class="back-link">← Back</a>
      <div class="detail-card">
        <div class="header">
          <h1>{{ owner.ownerName }}</h1>
          @if (canEdit()) {
            <a [routerLink]="['edit']" class="btn-outline">Edit</a>
          }
        </div>
        <div class="info-grid">
          <div class="info">
            <span>Email</span><strong>{{ owner.email }}</strong>
          </div>
          <div class="info">
            <span>Phone</span><strong>{{ owner.contactNumber }}</strong>
          </div>
          <div class="info">
            <span>Address</span><strong>{{ owner.homeAddress || '—' }}</strong>
          </div>
          <!-- The balance is the owner's and admins' only: the API leaves it out for vets. -->
          @if (owner.wallet !== null && owner.wallet !== undefined) {
            <div class="info">
              <span>Wallet Balance</span><strong>{{ owner.wallet | currency }}</strong>
            </div>
          }
        </div>
      </div>
      @if (owner.pets.length) {
        <div class="section-card">
          <h3>Pets ({{ owner.pets.length }})</h3>
          <div class="pets-grid">
            @for (pet of owner.pets; track pet.petId) {
              <a [routerLink]="['/pets', pet.petId]" class="pet-chip"
                >🐾 {{ pet.name }} <span class="sp">{{ pet.species }}</span></a
              >
            }
          </div>
        </div>
      }
      @if (wallet().length) {
        <div class="section-card">
          <h3>Wallet history</h3>
          <table class="ledger">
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
                  <td>{{ t.createdAt | date: 'medium' }}</td>
                  <td>{{ t.reference || t.type }}</td>
                  <td class="num" [class.out]="t.amount < 0" [class.in]="t.amount > 0">
                    {{ t.amount | currency }}
                  </td>
                  <td class="num">{{ t.balanceAfter | currency }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    } @else {
      <a routerLink="/pet-owners" class="back-link">← Back</a>
      <p>This owner could not be found.</p>
    }
  `,
  styles: [
    `
      .back-link {
        display: inline-block;
        margin-bottom: 1rem;
        color: #667eea;
        text-decoration: none;
      }
      .detail-card {
        background: #fff;
        border-radius: 12px;
        padding: 2rem;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
        margin-bottom: 1.5rem;
      }
      .header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1.5rem;
        h1 {
          margin: 0;
        }
      }
      .btn-outline {
        padding: 0.45rem 1rem;
        border: 1px solid #667eea;
        color: #667eea;
        border-radius: 8px;
        text-decoration: none;
        font-weight: 600;
        &:hover {
          background: #667eea;
          color: #fff;
        }
      }
      .info-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 1rem;
      }
      .info {
        display: flex;
        flex-direction: column;
        span {
          font-size: 0.8rem;
          color: #888;
        }
        strong {
          font-size: 0.95rem;
          color: #333;
        }
      }
      .section-card {
        background: #fff;
        border-radius: 12px;
        padding: 1.5rem;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
        h3 {
          margin: 0 0 1rem;
        }
      }
      .pets-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }
      .section-card + .section-card {
        margin-top: 1.5rem;
      }
      .ledger {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.9rem;
        th,
        td {
          text-align: left;
          padding: 0.5rem;
          border-bottom: 1px solid #edf2f7;
        }
        th {
          color: #888;
          font-weight: 600;
        }
        .num {
          text-align: right;
        }
        .out {
          color: #c53030;
        }
        .in {
          color: #2f855a;
        }
      }
      .pet-chip {
        padding: 0.4rem 0.9rem;
        background: #f0f4ff;
        border-radius: 20px;
        color: #333;
        text-decoration: none;
        font-size: 0.85rem;
        .sp {
          color: #888;
          font-size: 0.75rem;
          margin-left: 0.3rem;
        }
        &:hover {
          background: #667eea;
          color: #fff;
          .sp {
            color: rgba(255, 255, 255, 0.7);
          }
        }
      }
    `,
  ],
})
export class PetOwnerDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly ownerService = inject(PetOwnerService);
  private readonly auth = inject(AuthService);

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
