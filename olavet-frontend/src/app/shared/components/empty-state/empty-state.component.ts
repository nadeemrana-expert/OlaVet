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
      <app-icon [name]="icon()" [size]="26" [stroke]="1.7" />
      <div>
        <h2>{{ title() }}</h2>
        @if (message()) {
          <p>{{ message() }}</p>
        }
        <div class="next"><ng-content /></div>
      </div>
    </div>
  `,
  styles: [
    `
      .empty-state {
        display: flex;
        gap: 1rem;
        padding: 1.6rem 1.5rem;
        border-radius: var(--radius-lg);
        background: var(--wash);
        color: var(--ink-soft);
      }
      app-icon {
        margin-top: 0.05rem;
        color: var(--petrol);
      }
      h2 {
        color: var(--ink);
        font-size: var(--text-l);
      }
      p {
        max-width: 52ch;
        margin-top: 0.2rem;
      }
      .next:not(:empty) {
        margin-top: 0.9rem;
      }
    `,
  ],
})
export class EmptyStateComponent {
  readonly icon = input<IconName>('inbox');
  readonly title = input('Nothing here yet');
  readonly message = input('');
}
