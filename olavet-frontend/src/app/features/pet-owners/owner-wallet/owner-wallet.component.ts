import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PetOwner } from '../../../core/models';
import { NotificationService } from '../../../core/services/notification.service';
import { PetOwnerService } from '../../../core/services/pet-owner.service';
import { MoneyPipe, formatMoney } from '../../../shared/pipes/money.pipe';

const OTHER = 'Other';

/** An owner's balance, and the form with which an admin puts money on it that was paid at reception or by transfer. */
@Component({
  selector: 'app-owner-wallet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, DecimalPipe, MoneyPipe],
  templateUrl: './owner-wallet.component.html',
  styleUrl: './owner-wallet.component.scss',
})
export class OwnerWalletComponent {
  private readonly owners = inject(PetOwnerService);
  private readonly notify = inject(NotificationService);

  readonly owner = input.required<PetOwner>();
  /** The wallet has a new movement. */
  readonly toppedUp = output<void>();

  /** The owner's, until a top-up answers with the new one. */
  protected readonly balance = linkedSignal(() => this.owner().wallet);
  protected readonly open = signal(false);
  protected readonly saving = signal(false);

  protected readonly amounts = [2000, 5000, 10_000];
  protected readonly ways = ['Cash at reception', 'Bank transfer', OTHER];
  protected readonly form = inject(NonNullableFormBuilder).group({
    amount: [null as number | null, [Validators.min(1), Validators.max(1_000_000)]],
    way: ['', Validators.required],
    /** Another way, in words. The API writes "Top-up: " before them and keeps 200 characters of the whole. */
    words: [
      { value: '', disabled: true },
      [Validators.pattern(/\S/), Validators.required, Validators.maxLength(190)],
    ],
  });
  protected readonly f = this.form.controls;

  private readonly amountField = viewChild<ElementRef<HTMLElement>>('amountField');
  private readonly openButton = viewChild<ElementRef<HTMLElement>>('openButton');

  constructor() {
    this.f.way.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((way) => (way === OTHER ? this.f.words.enable() : this.f.words.disable()));

    // The keyboard goes along: into the form, and back to the button that opened it.
    let wasOpen = false;
    afterRenderEffect(() => {
      const open = this.open();
      if (open !== wasOpen) (open ? this.amountField() : this.openButton())?.nativeElement.focus();
      wasOpen = open;
    });
  }

  protected add(): void {
    const { amount, way, words } = this.form.getRawValue();
    // Said only now, not when the field is left: pressing one of the usual amounts leaves it too.
    if (amount === null) this.f.amount.setErrors({ required: true });
    if (amount === null || this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const { petOwnerId, ownerName } = this.owner();
    const reference = way === OTHER ? words.trim() : way.toLowerCase();
    this.saving.set(true);
    this.owners.addFunds(petOwnerId, { amount, reference }).subscribe({
      next: ({ wallet }) => {
        this.notify.success(
          `${formatMoney(amount)} added`,
          `${ownerName} has ${formatMoney(wallet)} now.`,
        );
        this.balance.set(wallet);
        this.close();
        this.toppedUp.emit();
      },
      error: () => this.saving.set(false), // the error interceptor has said why
    });
  }

  protected close(): void {
    this.open.set(false);
    this.saving.set(false);
    this.form.reset();
  }
}
