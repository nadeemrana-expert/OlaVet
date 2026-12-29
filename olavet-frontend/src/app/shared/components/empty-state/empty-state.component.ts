import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from '../icon/icon.component';
import { IconName } from '../icon/icons';

/** Nothing to show: says why, and what to do about it. Project a button for the next step. */
@Component({
  selector: 'app-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="empty-state">
      <app-icon [name]="icon()" [size]="34" [stroke]="1.5" />
      <h2>{{ title() }}</h2>
      @if (message()) {
        <p>{{ message() }}</p>
      }
      <ng-content />
    </div>
  `,
  styles: [
    `
      .empty-state {
        display: grid;
        justify-items: center;
        gap: 0.4rem;
        padding: 3rem 1.25rem;
        border: 1px dashed var(--line-strong);
        border-radius: var(--radius-lg);
        text-align: center;
        color: var(--ink-soft);
      }
      app-icon {
        color: var(--petrol);
      }
      h2 {
        margin-top: 0.35rem;
        color: var(--ink);
        font-size: 1.1rem;
      }
      p {
        max-width: 46ch;
      }
    `,
  ],
})
export class EmptyStateComponent {
  readonly icon = input<IconName>('inbox');
  readonly title = input('Nothing here yet');
  readonly message = input('');
}
