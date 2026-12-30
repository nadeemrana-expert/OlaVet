import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Observable, debounceTime, of } from 'rxjs';
import { load } from '../../load';

export interface PickerOption<T = unknown> {
  id: number;
  name: string;
  /** Tells two of the same name apart: "German Shepherd, of Mahnoor Khan". */
  detail?: string;
  /** The thing itself, for whoever asked. */
  item: T;
}

/**
 * A field to choose one of many (an owner, a patient): type a few letters and take a match, with the mouse or the
 * keyboard. A form control holds the chosen option, or null. The label names the field by `inputId`:
 *
 *   <label for="owner">Owner</label>
 *   <app-picker inputId="owner" formControlName="owner" [find]="find.owners" placeholder="Name or email" />
 *   <span id="owner-error" class="error">Choose whose pet it is</span>
 */
@Component({
  selector: 'app-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => PickerComponent), multi: true },
  ],
  template: `
    <input
      #field
      type="text"
      role="combobox"
      autocomplete="off"
      aria-autocomplete="list"
      [id]="inputId()"
      [value]="text()"
      [placeholder]="placeholder()"
      [disabled]="disabled()"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="inputId() + '-matches'"
      [attr.aria-activedescendant]="open() && matches()[active()] ? optionId(active()) : null"
      [attr.aria-describedby]="inputId() + (chosen()?.detail ? '-detail' : '-error')"
      (focus)="offer()"
      (click)="offer()"
      (blur)="leave()"
      (input)="type(field.value)"
      (keydown)="onKey($event)"
    />
    @if (open()) {
      <ul role="listbox" [id]="inputId() + '-matches'" aria-label="Matches">
        @for (option of matches(); track option.id; let i = $index) {
          <!-- The field handles the keys and keeps the focus, as in every combobox. -->
          <!-- eslint-disable-next-line @angular-eslint/template/click-events-have-key-events, @angular-eslint/template/interactive-supports-focus -->
          <li
            role="option"
            [id]="optionId(i)"
            [class.active]="i === active()"
            [attr.aria-selected]="i === active()"
            (pointerenter)="active.set(i)"
            (mousedown)="$event.preventDefault()"
            (click)="choose(option)"
          >
            {{ option.name }}
            @if (option.detail) {
              <small>{{ option.detail }}</small>
            }
          </li>
        } @empty {
          <li class="none" role="status">{{ found.loading() ? 'Searching…' : 'Nothing found' }}</li>
        }
      </ul>
    }
    @if (chosen()?.detail; as detail) {
      <p class="hint" [id]="inputId() + '-detail'">{{ detail }}</p>
    }
  `,
  styles: [
    `
      :host {
        position: relative;
        display: block;
      }
      :host(.ng-invalid.ng-touched) input {
        border-color: var(--bad);
      }
      ul {
        position: absolute;
        z-index: 30;
        top: calc(44px + 0.3rem);
        width: 100%;
        max-height: 19rem;
        overflow-y: auto;
        padding: 0.3rem;
        border-radius: var(--radius);
        background: var(--surface);
        box-shadow: var(--float);
      }
      li {
        padding: 0.5rem 0.65rem;
        border-radius: calc(var(--radius) - 2px);
        line-height: 1.3;
        cursor: pointer;

        &.active {
          background: var(--petrol-wash);
        }
      }
      small {
        display: block;
      }
      .none {
        color: var(--ink-soft);
        cursor: default;
      }
      .hint {
        margin-top: 0.35rem;
      }
    `,
  ],
})
export class PickerComponent implements ControlValueAccessor {
  readonly inputId = input.required<string>();
  /** The best matches for a text; for an empty one, what to offer first. */
  readonly find = input.required<(text: string) => Observable<PickerOption[]>>();
  readonly placeholder = input('');
  /** For a page without a form. */
  readonly picked = output<PickerOption | null>();

  protected readonly chosen = signal<PickerOption | null>(null);
  protected readonly text = linkedSignal(() => this.chosen()?.name ?? '');
  protected readonly disabled = signal(false);
  protected readonly open = signal(false);

  /** Nothing is asked for until someone comes to the field. */
  private readonly visited = signal(false);
  private readonly typed = toSignal(toObservable(this.text).pipe(debounceTime(250)), {
    initialValue: '',
  });
  protected readonly found = load(
    () => ({ find: this.visited() ? this.find() : null, text: this.typed().trim() }),
    ({ find, text }) => (find ? find(text) : of([])),
  );
  protected readonly matches = computed(() => this.found.value() ?? []);
  /** The first match, until the arrow keys or the mouse say otherwise. */
  protected readonly active = linkedSignal({ source: this.matches, computation: () => 0 });

  private changed: (value: PickerOption | null) => void = () => undefined;
  private touched: () => void = () => undefined;

  protected optionId(index: number): string {
    return `${this.inputId()}-${index}`;
  }

  /** Shows what there is, unless something is chosen: then only typing opens the list again. */
  protected offer(): void {
    this.visited.set(true);
    if (!this.chosen()) this.open.set(true);
  }
  protected type(text: string): void {
    if (this.chosen()) this.set(null);
    this.text.set(text);
    this.offer();
  }
  protected choose(option: PickerOption): void {
    this.set(option);
    this.open.set(false);
  }
  protected leave(): void {
    this.open.set(false);
    this.touched();
  }

  protected onKey(event: KeyboardEvent): void {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    const count = this.matches().length;
    if (step && !this.open()) this.open.set(true);
    else if (step && count) this.active.update((i) => (i + step + count) % count);
    else if (event.key === 'Enter' && this.open() && count)
      this.choose(this.matches()[this.active()]);
    else if (event.key === 'Escape' && this.open()) this.open.set(false);
    else return;
    event.preventDefault(); // neither move the cursor nor submit the form
  }

  private set(option: PickerOption | null): void {
    this.chosen.set(option);
    this.changed(option);
    this.picked.emit(option);
  }

  writeValue(value: PickerOption | null): void {
    this.chosen.set(value);
  }
  registerOnChange(fn: (value: PickerOption | null) => void): void {
    this.changed = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.touched = fn;
  }
  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }
}
