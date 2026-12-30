import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IconComponent, speciesIcon } from '../icon/icon.component';
import { coatFrom } from './coat';

/** A pet at a glance: its species, in the colours of its own coat ("Black and tan"). Decorative: name it beside. */
@Component({
  selector: 'app-pet-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <span
      aria-hidden="true"
      [style.--size.px]="size()"
      [style.--main]="coat()?.main"
      [style.--patch]="coat()?.patch"
      [style.color]="coat()?.ink"
    >
      <app-icon [name]="icon()" [size]="size() * 0.56" [stroke]="1.7" />
    </span>
  `,
  styles: [
    `
      span {
        display: grid;
        place-items: center;
        width: var(--size);
        height: var(--size);
        border-radius: 28%;
        background: linear-gradient(
          135deg,
          var(--main, var(--petrol-wash)) 74%,
          var(--patch, var(--petrol-wash)) 74.5%
        );
        box-shadow: inset 0 0 0 1px rgb(21 32 34 / 10%);
        color: var(--petrol);
      }
    `,
  ],
})
export class PetAvatarComponent {
  readonly species = input<string | null | undefined>('');
  /** The owner's description of its colour. */
  readonly color = input<string | null | undefined>('');
  readonly size = input(46);
  protected readonly icon = computed(() => speciesIcon(this.species()));
  protected readonly coat = computed(() => coatFrom(this.color()));
}
