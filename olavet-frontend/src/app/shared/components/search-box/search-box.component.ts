import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  input,
  output,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';

@Component({
  selector: 'app-search-box',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <div class="search-box">
      <span class="search-icon" aria-hidden="true">🔍</span>
      <input
        [formControl]="searchControl"
        [placeholder]="placeholder()"
        [attr.aria-label]="placeholder()"
        type="search"
      />
      @if (value()) {
        <button type="button" class="clear-btn" (click)="clear()" aria-label="Clear search">
          ✕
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
        background: #fff;
        border: 2px solid #e2e8f0;
        border-radius: 10px;
        transition: border-color 0.2s;
        &:focus-within {
          border-color: #667eea;
        }
      }
      .search-icon {
        padding: 0 0.75rem;
        font-size: 1rem;
      }
      input {
        flex: 1;
        padding: 0.65rem 0;
        border: none;
        outline: none;
        font-size: 0.95rem;
        background: transparent;
      }
      /* The browser's own clear button would sit next to ours. */
      input::-webkit-search-cancel-button {
        display: none;
      }
      .clear-btn {
        background: none;
        border: none;
        padding: 0 0.75rem;
        cursor: pointer;
        color: #999;
        font-size: 0.9rem;
      }
    `,
  ],
})
export class SearchBoxComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  readonly placeholder = input('Search...');
  readonly debounce = input(400);
  readonly searchChange = output<string>();

  readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly value = toSignal(this.searchControl.valueChanges, { initialValue: '' });

  ngOnInit(): void {
    // In ngOnInit, not the constructor: the debounce input isn't set until then.
    this.searchControl.valueChanges
      .pipe(
        debounceTime(this.debounce()),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((value) => this.searchChange.emit(value));
  }

  clear(): void {
    this.searchControl.setValue('');
  }
}
