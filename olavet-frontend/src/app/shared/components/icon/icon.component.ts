import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ICONS, IconName } from './icons';

/** A line icon. Always decorative: the text beside it (or the button's aria-label) carries the meaning. */
@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      viewBox="0 0 24 24"
      [attr.width]="size()"
      [attr.height]="size()"
      fill="none"
      stroke="currentColor"
      [attr.stroke-width]="stroke()"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      @for (d of paths(); track d) {
        <path [attr.d]="d" />
      }
    </svg>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        flex: none;
      }
    `,
  ],
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly size = input(18);
  readonly stroke = input(1.9);
  protected readonly paths = computed(() => ICONS[this.name()]);
}

/** The icon for a pet's species; a paw for any other animal. */
export function speciesIcon(species: string | null | undefined): IconName {
  const icons: Record<string, IconName> = {
    dog: 'dog',
    cat: 'cat',
    bird: 'bird',
    parrot: 'bird',
    rabbit: 'rabbit',
    fish: 'fish',
    turtle: 'turtle',
  };
  return icons[(species ?? '').toLowerCase()] ?? 'paw';
}
