import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-pagination',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    @if (totalPages() > 1) {
      <nav class="pagination" aria-label="Pages">
        <button
          type="button"
          (click)="go(currentPage() - 1)"
          [disabled]="currentPage() === 1"
          class="page-btn"
        >
          <app-icon name="left" [size]="16" /> Prev
        </button>
        @for (p of pages(); track p) {
          <button
            type="button"
            (click)="go(p)"
            [class.active]="p === currentPage()"
            [attr.aria-current]="p === currentPage() ? 'page' : null"
            class="page-btn page-number"
          >
            {{ p }}
          </button>
        }
        <button
          type="button"
          (click)="go(currentPage() + 1)"
          [disabled]="currentPage() === totalPages()"
          class="page-btn"
        >
          Next <app-icon name="right" [size]="16" />
        </button>
        <span class="page-info"
          >Page {{ currentPage() }} of {{ totalPages() }}, {{ totalCount() }} in all</span
        >
      </nav>
    }
  `,
  styles: [
    `
      .pagination {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.25rem;
        margin-top: 1.1rem;
      }
      .page-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.25rem;
        min-width: 38px;
        min-height: 38px;
        padding: 0.25rem 0.65rem;
        border: 0;
        border-radius: var(--radius);
        background: none;
        color: var(--petrol);
        font-weight: 600;

        &:hover:not(:disabled):not(.active) {
          background: var(--petrol-wash);
        }
        &:disabled {
          color: var(--ink-soft);
          opacity: 0.55;
        }
        &.active {
          background: var(--petrol);
          color: #fff;
        }
      }
      .page-info {
        margin-left: auto;
        color: var(--ink-soft);
        font-size: 0.92rem;
      }
    `,
  ],
})
export class PaginationComponent {
  readonly currentPage = input(1);
  readonly totalPages = input(1);
  readonly totalCount = input(0);
  readonly pageChange = output<number>();

  /** Up to two pages either side of the current one. */
  readonly pages = computed(() => {
    const delta = 2;
    const range: number[] = [];
    const last = Math.min(this.totalPages(), this.currentPage() + delta);
    for (let i = Math.max(1, this.currentPage() - delta); i <= last; i++) {
      range.push(i);
    }
    return range;
  });

  go(page: number): void {
    if (page >= 1 && page <= this.totalPages() && page !== this.currentPage()) {
      this.pageChange.emit(page);
    }
  }
}
