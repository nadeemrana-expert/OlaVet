import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { PagedResult } from '../../../core/models';
import { IconComponent } from '../icon/icon.component';

/** Which part of a long list is on screen, and the way to the rest. */
@Component({
  selector: 'app-pagination',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    @if (page().totalPages > 1) {
      <nav class="pagination" aria-label="Pages">
        <button
          type="button"
          (click)="go(page().page - 1)"
          [disabled]="page().page === 1"
          class="page-btn"
        >
          <app-icon name="left" [size]="16" /> <span class="word">Prev</span>
        </button>
        @for (p of pages(); track p) {
          @if (p < 0) {
            <span class="gap" aria-hidden="true">…</span>
          } @else {
            <button
              type="button"
              (click)="go(p)"
              [class.active]="p === page().page"
              [attr.aria-current]="p === page().page ? 'page' : null"
              class="page-btn page-number"
            >
              {{ p }}
            </button>
          }
        }
        <button
          type="button"
          (click)="go(page().page + 1)"
          [disabled]="page().page === page().totalPages"
          class="page-btn"
        >
          <span class="word">Next</span> <app-icon name="right" [size]="16" />
        </button>
        <span class="page-info">{{ range() }}</span>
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
        /* The first arrow lines up with the list above it. */
        margin: 1.1rem 0 0 -1rem;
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
      .gap {
        min-width: 1.5rem;
        color: var(--ink-soft);
        text-align: center;
      }
      /* The arrows say enough where the numbers need the room. */
      @media (max-width: 640px) {
        .word {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
        }
      }
      .page-info {
        margin-left: auto;
        color: var(--ink-soft);
        font-size: var(--text-m);
      }
    `,
  ],
})
export class PaginationComponent {
  readonly page = input.required<PagedResult<unknown>>();
  readonly pageChange = output<number>();

  /** "1-20 of 47" */
  protected readonly range = computed(() => {
    const { page, pageSize, totalCount } = this.page();
    return `${(page - 1) * pageSize + 1}-${Math.min(page * pageSize, totalCount)} of ${totalCount}`;
  });

  /** The first, the last, and those around the current one; -1 and -2 stand for what is left out between them. */
  protected readonly pages = computed(() => {
    const { page, totalPages } = this.page();
    const wanted = [1, page - 1, page, page + 1, totalPages];
    if (page <= 3) wanted.push(2, 3);
    if (page >= totalPages - 2) wanted.push(totalPages - 1, totalPages - 2);
    const shown = [...new Set(wanted)]
      .filter((p) => p >= 1 && p <= totalPages)
      .sort((a, b) => a - b);
    return shown.flatMap((p, i) => {
      const missing = i > 0 ? p - shown[i - 1] - 1 : 0;
      if (missing === 1) return [p - 1, p];
      return missing ? [i === 1 ? -1 : -2, p] : [p];
    });
  });

  protected go(page: number): void {
    if (page >= 1 && page <= this.page().totalPages && page !== this.page().page) {
      this.pageChange.emit(page);
    }
  }
}
