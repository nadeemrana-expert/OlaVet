import { ElementRef, Injector, afterNextRender, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { EMPTY, Observable, catchError, from, mergeMap, tap } from 'rxjs';
import { reasonOf } from '../core/interceptors/error.interceptor';
import { formatMoney } from './pipes/money.pipe';
import { plural } from './pipes/plural.pipe';

// For an editor that is a long list with one Save: a lab's fees, a pharmacy's stock. What someone typed stays a draft
// until the API has taken it, row by row.

/** What someone typed as an amount: "1,500" and "Rs 1500" are 1500, nothing is null, and "abc" is NaN. */
export function parseAmount(text: string): number | null {
  const digits = text.replace(/^\s*rs\.?|[\s,]/gi, '');
  if (!digits) return null;
  return /^\d*\.?\d+$/.test(digits) ? Number(digits) : NaN;
}

/** An amount as it stands in a field that says "(Rs)": "1,500", "1,234.50", or nothing. */
export const amountText = (amount: number | null | undefined): string =>
  amount == null ? '' : formatMoney(amount).replace(/^Rs\s/, '');

/** What is wrong with a price that stands in for the catalogue's; '' when the API will take it. */
export function priceProblem(price: number | null): string {
  if (price === null) return '';
  if (!(price > 0 && price <= 1_000_000)) return 'Enter 1 to 1,000,000, or nothing';
  return Math.abs(price * 100 - Math.round(price * 100)) > 1e-6 ? 'Use two decimals at most' : '';
}

/** "3 changes", nothing for none, and which of them can't be saved as they are: "3 changes, 1 to check". */
export function changesText(rows: readonly { complaint: string }[]): string {
  if (!rows.length) return '';
  const toCheck = rows.filter((row) => row.complaint).length;
  if (toCheck === rows.length) return `Check ${plural(toCheck, 'change')}`;
  return plural(rows.length, 'change') + (toCheck ? `, ${toCheck} to check` : '');
}

/** Which row it is, what someone wants to change about it, and what keeps it from being saved. */
export interface DraftRow<D> {
  id: number;
  draft: D;
  problem: string;
}

/** The drafts of a list by the id of their row. Create it while the component is being constructed. */
export class Drafts<D extends { refusal?: string }> {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly drafts = signal<ReadonlyMap<number, D>>(new Map());

  readonly all = this.drafts.asReadonly();
  readonly saving = signal(false);
  /** The row someone is typing in: half a number isn't a mistake yet. */
  readonly typingIn = signal<number | null>(null);

  set(id: number, draft: D): void {
    this.drafts.update((all) => new Map(all).set(id, draft));
  }
  drop(id: number): void {
    this.drafts.update((all) => new Map([...all].filter(([other]) => other !== id)));
  }
  clear(): void {
    this.drafts.set(new Map());
  }

  startTyping(id: number, complaint: string): void {
    if (!complaint) this.typingIn.set(id); // what was wrong before stays in sight until it is right
  }
  stopTyping({ currentTarget, relatedTarget }: FocusEvent): void {
    if (!(currentTarget as Element).contains(relatedTarget as Node | null)) this.typingIn.set(null);
  }

  /**
   * One request per row that can be saved, four at a time. What the API refuses stays a draft with the reason, and so
   * does what was typed on meanwhile. `done` hears which rows were saved.
   */
  save<R extends DraftRow<D>>(
    rows: readonly R[],
    send: (row: R) => Observable<unknown>,
    done: (saved: R[], refused: number) => void,
  ): void {
    if (this.saving()) return;
    this.typingIn.set(null);
    this.saving.set(true);
    const saved: R[] = [];
    from(rows.filter((row) => !row.problem))
      .pipe(
        mergeMap(
          (row) =>
            send(row).pipe(
              tap(() => {
                saved.push(row);
                if (this.drafts().get(row.id) === row.draft) this.drop(row.id);
              }),
              catchError((error: HttpErrorResponse) => {
                if (this.drafts().get(row.id) === row.draft)
                  this.set(row.id, { ...row.draft, refusal: refusalOf(error) });
                return EMPTY;
              }),
            ),
          4,
        ),
      )
      .subscribe({
        complete: () => {
          this.saving.set(false);
          done(saved, rows.length - saved.length);
          afterNextRender(() => this.focusNext(), { injector: this.injector });
        },
      });
  }

  /** To the first row that needs another look. Otherwise only when the Save button went away with the focus. */
  private focusNext(): void {
    const wrong =
      this.host.querySelector<HTMLElement>('[aria-invalid=true]') ??
      this.host.querySelector<HTMLElement>('.wrong input');
    if (wrong) wrong.focus();
    else if (document.activeElement === document.body) this.host.focus({ preventScroll: true });
  }
}

function refusalOf({ status, error }: HttpErrorResponse): string {
  if (status === 0) return 'Not saved: no connection';
  if (status === 429) return 'Not saved: too many changes at once. Wait a minute, then save again.';
  return reasonOf(error) ?? 'Not saved. Try again in a minute.';
}
