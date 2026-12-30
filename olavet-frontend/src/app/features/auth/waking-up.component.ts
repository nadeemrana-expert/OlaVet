import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { map, of, switchMap, timer } from 'rxjs';

/**
 * Under a button that is waiting for the API: after four seconds, why it takes so long (docs/deployment.md, "Cold
 * starts"). Until then, what stands inside it.
 */
@Component({
  selector: 'app-waking-up',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status' },
  template: `
    @if (long()) {
      <p class="hint">OlaVet is waking up after a quiet while. This can take up to a minute.</p>
    } @else {
      <ng-content />
    }
  `,
  styles: [
    `
      p {
        margin-top: 0.6rem;
      }
    `,
  ],
})
export class WakingUpComponent {
  readonly waiting = input.required<boolean>();

  protected readonly long = toSignal(
    toObservable(this.waiting).pipe(
      switchMap((waiting) => (waiting ? timer(4000).pipe(map(() => true)) : of(false))),
    ),
    { initialValue: false },
  );
}
