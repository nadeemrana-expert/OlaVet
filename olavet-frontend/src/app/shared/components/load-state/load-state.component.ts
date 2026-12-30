import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Loaded } from '../../load';
import { EmptyStateComponent } from '../empty-state/empty-state.component';
import { LoadingSpinnerComponent } from '../loading-spinner/loading-spinner.component';

/**
 * What stands in for data that isn't there: placeholder lines while it loads, a way to try again when it failed, and
 * a plain answer when there is no such thing.
 *
 *   @if (pets.value(); as pets) { … } @else { <app-load-state [of]="pets" what="Your pets" /> }
 */
@Component({
  selector: 'app-load-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyStateComponent, LoadingSpinnerComponent],
  template: `
    @if (of().loading()) {
      <app-loading-spinner [message]="'Loading: ' + what()" />
    } @else if (of().missing()) {
      <app-empty-state
        icon="search"
        [title]="what() + ' could not be found'"
        message="The link may be old, or it leads to something that isn't yours to see."
      />
    } @else if (of().failed()) {
      <app-empty-state icon="error" [title]="what() + ' could not be loaded'">
        <button type="button" class="btn btn-outline" (click)="of().reload()">Try again</button>
      </app-empty-state>
    }
  `,
})
export class LoadStateComponent {
  readonly of = input.required<Loaded<unknown>>();
  /** What is loading, as a heading would say it: "Your pets". */
  readonly what = input.required<string>();
}
