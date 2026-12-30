import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  input,
  model,
} from '@angular/core';
import { IconComponent } from '../../../shared/components/icon/icon.component';

/** How many of one thing: "Add" as long as there are none, then the number between a minus and a plus. */
@Component({
  selector: 'app-amount',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    @if (count()) {
      <div class="stepper" role="group" [attr.aria-label]="of()">
        <button type="button" aria-label="One less" (click)="change(count() - 1)">
          <app-icon name="minus" [size]="16" [stroke]="2.4" />
        </button>
        <input
          #field
          inputmode="numeric"
          maxlength="3"
          [attr.aria-label]="'Quantity of ' + of()"
          [value]="count()"
          (change)="type(field)"
        />
        <button
          type="button"
          class="more"
          aria-label="One more"
          [attr.aria-disabled]="count() >= most()"
          (click)="change(count() + 1)"
        >
          <app-icon name="plus" [size]="16" [stroke]="2.4" />
        </button>
      </div>
    } @else {
      <button type="button" class="btn-sm add" (click)="change(1)">
        Add<span class="sr-only"> {{ of() }}</span>
      </button>
    }
  `,
  styleUrl: './amount.component.scss',
})
export class AmountComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  readonly count = model.required<number>();
  readonly most = input.required<number>();
  /** The thing's name, for who doesn't see the row. */
  readonly of = input.required<string>();

  protected change(count: number): void {
    const [before, now] = [this.count(), Math.min(Math.max(count, 0), this.most())];
    this.count.set(now);
    if (before && now) return;
    // The button that was pressed has made way for others: the keyboard goes on from there.
    afterNextRender(() => this.host.querySelector<HTMLElement>('.more, .add')?.focus(), {
      injector: this.injector,
    });
  }

  protected type(field: HTMLInputElement): void {
    const typed = parseInt(field.value, 10);
    if (typed >= 0) this.change(typed);
    field.value = String(this.count()); // also after "abc", or more than there are
  }
}
