import { TestBed } from '@angular/core/testing';
import { PaginationComponent } from './pagination.component';

describe('PaginationComponent', () => {
  const render = async (currentPage: number, totalPages: number) => {
    const fixture = TestBed.createComponent(PaginationComponent);
    fixture.componentRef.setInput('currentPage', currentPage);
    fixture.componentRef.setInput('totalPages', totalPages);
    fixture.componentRef.setInput('totalCount', totalPages * 10);
    await fixture.whenStable();
    return fixture;
  };

  const numbers = (el: HTMLElement) =>
    [...el.querySelectorAll('.page-number')].map((b) => b.textContent?.trim());

  it('renders nothing for a single page', async () => {
    const fixture = await render(1, 1);
    expect((fixture.nativeElement as HTMLElement).querySelector('nav')).toBeNull();
  });

  it('shows up to two pages either side of the current one', async () => {
    const fixture = await render(5, 9);
    expect(numbers(fixture.nativeElement)).toEqual(['3', '4', '5', '6', '7']);
  });

  it('follows the current page when the input changes', async () => {
    const fixture = await render(1, 9);
    fixture.componentRef.setInput('currentPage', 9);
    await fixture.whenStable();
    expect(numbers(fixture.nativeElement)).toEqual(['7', '8', '9']);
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
