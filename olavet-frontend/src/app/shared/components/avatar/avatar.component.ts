import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IconComponent } from '../icon/icon.component';
import { IconName } from '../icon/icons';

/** Initials for a person ("Dr. Ayesha Khan" gives AK), or an icon for a pet or a place. */
@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <span [class.icon]="!!icon()" [style.--size.px]="size()" aria-hidden="true">
      @if (icon(); as icon) {
        <app-icon [name]="icon" [size]="size() * 0.52" [stroke]="1.7" />
      } @else {
        {{ initials() }}
      }
    </span>
  `,
  styles: [
    `
      span {
        display: grid;
        place-items: center;
        width: var(--size);
        height: var(--size);
        border-radius: 50%;
        background: var(--petrol-wash);
        color: var(--petrol);
        font-weight: 650;
        font-size: max(0.82rem, calc(var(--size) * 0.36));
        letter-spacing: 0.01em;
      }
      .icon {
        border-radius: var(--radius-lg);
      }
    `,
  ],
})
export class AvatarComponent {
  readonly name = input('');
  readonly icon = input<IconName | null>(null);
  readonly size = input(46);
  protected readonly initials = computed(() => {
    const words = this.name()
      .replace(/^dr\.?\s+/i, '')
      .split(/\s+/)
      .filter(Boolean);
    return (
      (words[0]?.[0] ?? '') + (words.length > 1 ? words[words.length - 1][0] : '')
    ).toUpperCase();
  });
}
