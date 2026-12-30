import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
  signal,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { PASSWORD_HINT, PASSWORD_PARTS } from '../../password-rules';
import { IconComponent } from '../icon/icon.component';

/**
 * A field for a password, with a word to show it and its error under it. A `fresh` one is being chosen: it says the
 * rules, and ticks them off while they are met. The label names the field by `inputId`:
 *
 *   <label for="password">Password</label>
 *   <app-password-field #password inputId="password" [control]="f.password" [error]="…" fresh />
 *
 * A field to type it once more follows `password.shown()`.
 */
@Component({
  selector: 'app-password-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent],
  template: `
    <div class="field">
      <input
        [id]="inputId()"
        [type]="shown() ? 'text' : 'password'"
        [formControl]="control()"
        [autocomplete]="fresh() ? 'new-password' : 'current-password'"
        [class.invalid]="error()"
        [attr.aria-invalid]="!!error() || null"
        [attr.aria-describedby]="describedBy()"
        autocapitalize="none"
        spellcheck="false"
      />
      <button type="button" (click)="shown.set(!shown())">
        {{ shown() ? 'Hide' : 'Show' }}<span class="sr-only"> {{ name() }}</span>
      </button>
    </div>
    @if (error()) {
      <p class="error" [id]="inputId() + '-error'">{{ error() }}</p>
    }
    @if (fresh()) {
      <div class="hint" [id]="inputId() + '-rules'">
        @if (control().value) {
          <ul>
            @for (part of parts; track part.text) {
              <li [class.met]="part.isIn(control().value)">
                @if (part.isIn(control().value)) {
                  <app-icon name="check" [size]="14" [stroke]="3" />
                }
                {{ part.text }}
                <span class="sr-only">{{
                  part.isIn(control().value) ? 'is in it' : 'is missing'
                }}</span>
              </li>
            }
          </ul>
        } @else {
          {{ hint }}
        }
      </div>
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .field {
        position: relative;
      }
      input {
        padding-right: 4.5rem;

        /* Edge's own eye. */
        &::-ms-reveal {
          display: none;
        }
        /* The page decides what is wrong, in its error. */
        &.ng-touched:not(.invalid, :hover, :focus) {
          border-color: var(--line-field);
        }
      }
      button {
        position: absolute;
        inset: 0 0 0 auto;
        padding: 0 0.9rem;
        border: 0;
        border-radius: var(--radius);
        background: none;
        color: var(--petrol);
        font-weight: 600;
        font-size: var(--text-m);

        &:hover {
          text-decoration: underline;
          text-underline-offset: 0.18em;
        }
        &:focus-visible {
          outline-offset: -5px;
        }
      }
      .error,
      .hint {
        margin-top: 0.35rem;
      }
      ul {
        display: flex;
        flex-wrap: wrap;
        gap: 0 1rem;
      }
      li {
        position: relative;
        padding-left: 1.2rem;

        /* Not yet: a dot, where the tick will be. */
        &:not(.met)::before {
          content: '';
          position: absolute;
          top: calc(0.75em - 2px);
          left: 5px;
          width: 4px;
          height: 4px;
          border-radius: 50%;
          background: currentColor;
        }
        &.met {
          color: var(--good);
        }
      }
      app-icon {
        position: absolute;
        top: calc(0.75em - 7px);
        left: 0;
      }
    `,
  ],
})
export class PasswordFieldComponent {
  readonly inputId = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  /** What is wrong, once that should be said. */
  readonly error = input<string | null>(null);
  /** A new password: with the rules it has to meet. */
  readonly fresh = input(false, { transform: booleanAttribute });
  /** What the button shows, to a screen reader. */
  readonly name = input('password');

  readonly shown = signal(false);

  protected readonly hint = PASSWORD_HINT;
  protected readonly parts = PASSWORD_PARTS;
  protected readonly describedBy = computed(
    () =>
      [this.error() && `${this.inputId()}-error`, this.fresh() && `${this.inputId()}-rules`]
        .filter(Boolean)
        .join(' ') || null,
  );
}
