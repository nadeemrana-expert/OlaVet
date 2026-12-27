import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-pagination',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (totalPages() > 1) {
      <nav class="pagination" aria-label="Pages">
        <button
          type="button"
          (click)="go(currentPage() - 1)"
          [disabled]="currentPage() === 1"
          class="page-btn"
        >
          ← Prev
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
          Next →
        </button>
        <span class="page-info"
          >Page {{ currentPage() }} of {{ totalPages() }} ({{ totalCount() }} items)</span
        >
      </nav>
    }
  `,
  styles: [
    `
      .pagination {
        display: flex;
        align-items: center;
        gap: 0.25rem;
        flex-wrap: wrap;
        margin-top: 1rem;
      }
      .page-btn {
        padding: 0.4rem 0.75rem;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        background: #fff;
        cursor: pointer;
        font-size: 0.85rem;
        transition: all 0.2s;
        &:hover:not(:disabled):not(.active) {
          background: #f7fafc;
          border-color: #667eea;
        }
        &:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }
        &.active {
          background: #667eea;
          color: #fff;
          border-color: #667eea;
        }
      }
      .page-info {
        margin-left: auto;
        font-size: 0.8rem;
        color: #888;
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
