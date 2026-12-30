import { TestBed } from '@angular/core/testing';
import { pageOf, textOf } from '../../../../testing';
import { PaginationComponent } from './pagination.component';

describe('PaginationComponent', () => {
  /** Pages of 10, the last one with 7. */
  const pageAt = (page: number, totalPages: number) => ({
    ...pageOf([]),
    page,
    pageSize: 10,
    totalPages,
    totalCount: totalPages * 10 - 3,
  });
  const render = async (page: number, totalPages: number) => {
    const fixture = TestBed.createComponent(PaginationComponent);
    fixture.componentRef.setInput('page', pageAt(page, totalPages));
    await fixture.whenStable();
    return fixture;
  };

  const numbers = (el: HTMLElement) =>
    [...el.querySelectorAll('.page-number')].map((b) => b.textContent?.trim());

  it('renders nothing for a single page', async () => {
    const fixture = await render(1, 1);
    expect((fixture.nativeElement as HTMLElement).querySelector('nav')).toBeNull();
  });

  it('shows the pages around the current one, and always the first and the last', async () => {
    const shown = async (page: number, of: number) => {
      const element = (await render(page, of)).nativeElement as HTMLElement;
      return [...element.querySelectorAll('.page-number, .gap')]
        .map((e) => e.textContent?.trim())
        .join(' ');
    };
    expect(await shown(1, 9)).toBe('1 2 3 … 9');
    expect(await shown(5, 9)).toBe('1 … 4 5 6 … 9');
    expect(await shown(8, 9)).toBe('1 … 7 8 9');
    expect(await shown(4, 9)).toBe('1 2 3 4 5 … 9'); // a gap of one page is that page
    expect(await shown(2, 3)).toBe('1 2 3');
  });

  it('follows the current page when the input changes', async () => {
    const fixture = await render(1, 9);
    expect(textOf(fixture.nativeElement)).toContain('1-10 of 87');
    fixture.componentRef.setInput('page', pageAt(9, 9));
    await fixture.whenStable();
    expect(numbers(fixture.nativeElement)).toEqual(['1', '7', '8', '9']);
    expect(textOf(fixture.nativeElement)).toContain('81-87 of 87');
  });

  it('emits the page clicked, but not the current page or past the ends', async () => {
    const fixture = await render(1, 3);
    const emitted: number[] = [];
    fixture.componentInstance.pageChange.subscribe((p) => emitted.push(p));
    const el = fixture.nativeElement as HTMLElement;
    const [prev, ...rest] = [...el.querySelectorAll('button')];
    const next = rest[rest.length - 1];

    prev.click(); // disabled on page 1
    (el.querySelector('.page-number.active') as HTMLButtonElement).click();
    next.click();

    expect(emitted).toEqual([2]);
  });
});
