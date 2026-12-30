import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, filter } from 'rxjs';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-search-box',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent],
  template: `
    <div class="search-box">
      <app-icon name="search" />
      <input
        #input
        [formControl]="searchControl"
        [placeholder]="placeholder()"
        [attr.aria-label]="'Search: ' + placeholder()"
        type="search"
      />
      @if (typed()) {
        <button
          type="button"
          class="clear-btn"
          (click)="clear(); input.focus()"
          aria-label="Clear search"
        >
          <app-icon name="close" [size]="16" />
        </button>
      }
    </div>
  `,
  styles: [
    `
      .search-box {
        position: relative;
        display: flex;
        align-items: center;
        color: var(--ink-soft);
      }
      app-icon {
        position: absolute;
        left: 0.8rem;
        pointer-events: none;
      }
      input {
        padding-inline: 2.5rem 0.75rem;
        color: var(--ink);

        &:has(+ .clear-btn) {
          padding-right: 2.5rem;
        }
      }
      /* The browser's own clear button would sit next to ours. */
      input::-webkit-search-cancel-button {
        display: none;
      }
      .clear-btn {
        position: absolute;
        right: 0.3rem;
        display: grid;
        place-items: center;
        width: 34px;
        height: 34px;
        border: 0;
        background: none;
        color: inherit;

        app-icon {
          position: static;
        }
      }
    `,
  ],
})
export class SearchBoxComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  /** What it looks through, "Pet or owner": the magnifying glass already says that it searches. */
  readonly placeholder = input('Name');
  /** The term the list already has, e.g. from the address. */
  readonly value = input('');
  readonly debounce = input(400);
  readonly searchChange = output<string>();

  readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly typed = toSignal(this.searchControl.valueChanges, { initialValue: '' });
  /** What the list searches for, as far as this box knows. */
  private searched = '';

  constructor() {
    // The page changed the term itself ("Clear the filters", its link in the menu): the box follows. The echo of what
    // was typed here changes nothing; the typing may have gone on.
    effect(() => {
      const value = this.value();
      if (value !== this.searched.trim()) {
        this.searched = value;
        this.searchControl.setValue(value);
      }
    });
  }

  ngOnInit(): void {
    // In ngOnInit, not the constructor: the inputs aren't set until then.
    this.searched = this.value();
    this.searchControl.setValue(this.searched);
    this.searchControl.valueChanges
      .pipe(
        debounceTime(this.debounce()),
        filter((term) => term !== this.searched),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((term) => {
        this.searched = term;
        this.searchChange.emit(term);
      });
  }

  clear(): void {
    this.searchControl.setValue('');
  }
}
