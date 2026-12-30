import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { urlFilters } from './url-filters';

@Component({ changeDetection: ChangeDetectionStrategy.OnPush, template: '' })
class ListComponent {
  readonly filters = urlFilters({ page: 1, status: '', search: '' });
}

describe('urlFilters', () => {
  async function open(url: string) {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'list', component: ListComponent }])],
    });
    const harness = await RouterTestingHarness.create();
    const list = await harness.navigateByUrl(url, ListComponent);
    const change = async (value: Parameters<typeof list.filters.set>[0]) => {
      list.filters.set(value);
      await harness.fixture.whenStable();
      return TestBed.inject(Router).url;
    };
    return { filters: list.filters, change };
  }

  it('reads the address, with defaults for the rest', async () => {
    const { filters } = await open('/list?status=Pending&page=3');
    expect(filters.value()).toEqual({ page: 3, status: 'Pending', search: '' });
  });

  it('puts changes in the address, without the defaults, and starts again at page 1', async () => {
    const { filters, change } = await open('/list?page=3');
    expect(await change({ status: 'Pending' })).toBe('/list?status=Pending');
    expect(filters.value()).toEqual({ page: 1, status: 'Pending', search: '' });
    expect(await change({ page: 2 })).toBe('/list?status=Pending&page=2');
    expect(await change({ status: '' })).toBe('/list');
  });

  it("doesn't trust a page number that isn't one", async () => {
    const { filters } = await open('/list?page=abc');
    expect(filters.value().page).toBe(1);
  });
});
