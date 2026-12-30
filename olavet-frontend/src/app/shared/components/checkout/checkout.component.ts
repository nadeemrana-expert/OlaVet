import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PetOwner } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { MoneyPipe, formatMoney } from '../../pipes/money.pipe';

/** One of the things that are paid for: "2 × Meloxicam 1 mg". */
export interface BillLine {
  name: string;
  amount: number;
}

/**
 * A page where someone spends money: what there is to choose, and beside it a bill that fills in as they do, with the
 * one button that pays. On smaller screens the bill comes last, and a bar at the foot keeps the button in reach.
 *
 *   <app-checkout heading="Your order" verb="Order" [lines]="…" [total]="…" [payer]="owner.value()" (pay)="order()">
 *     … what there is to choose …
 *     <ng-container summary> … under the heading: when, with whom … </ng-container>
 *     <ng-container details> … what else to fill in before paying … </ng-container>
 *     <ng-container bar> … all of it in two short lines … </ng-container>
 *   </app-checkout>
 *
 * It isn't a form on purpose: Enter in one of its fields would pay.
 */
@Component({
  selector: 'app-checkout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MoneyPipe],
  templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.scss',
})
export class CheckoutComponent {
  private readonly auth = inject(AuthService);

  readonly heading = input.required<string>();
  /** What the button does besides paying. */
  readonly verb = input.required<'Book' | 'Order'>();
  readonly lines = input<readonly BillLine[]>([]);
  readonly total = input.required<number>();
  /** The owner whose wallet pays. An admin may spend from someone else's. */
  readonly payer = input<PetOwner>();
  /** What the button waits for, as something to do: "Choose a time". */
  readonly missing = input('');
  /** Nothing to pay for yet: only the summary shows, which says how to begin. */
  readonly empty = input(false, { transform: booleanAttribute });
  readonly saving = input(false);
  readonly pay = output();

  protected readonly own = computed(
    () => this.payer()?.petOwnerId === this.auth.currentUser()?.petOwnerId,
  );
  /** How much the wallet lacks. */
  protected readonly short = computed(() =>
    Math.max(0, this.total() - (this.payer()?.wallet ?? Infinity)),
  );
  protected readonly ready = computed(() => !this.missing() && !this.short() && !this.saving());
  protected readonly label = computed(() =>
    this.saving() ? `${this.verb()}ing…` : `${this.verb()} and pay`,
  );
  protected readonly fullLabel = computed(() =>
    this.total() && !this.saving() ? `${this.label()} ${formatMoney(this.total())}` : this.label(),
  );
}
