import { TestBed } from '@angular/core/testing';
import { SearchBoxComponent } from './search-box.component';

describe('SearchBoxComponent', () => {
  beforeEach(() =>
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
    }),
  );
  afterEach(() => vi.useRealTimers());

  function show(value = '') {
    const fixture = TestBed.createComponent(SearchBoxComponent);
    fixture.componentRef.setInput('placeholder', 'Pet or owner');
    fixture.componentRef.setInput('value', value);
    const searched = vi.fn();
    fixture.componentInstance.searchChange.subscribe(searched);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const input = element.querySelector('input')!;
    const type = (text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const setTerm = (term: string) => {
      fixture.componentRef.setInput('value', term);
      fixture.detectChanges();
    };
    return { element, input, type, searched, setTerm };
  }

  it('says what it looks through, and searches once the typing pauses', () => {
    const { input, type, searched } = show();
    expect(input.placeholder).toBe('Pet or owner');
    expect(input.getAttribute('aria-label')).toBe('Search: Pet or owner');

    type('br');
    vi.advanceTimersByTime(200);
    type('bruno');
    vi.advanceTimersByTime(399);
    expect(searched).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(searched.mock.calls).toEqual([['bruno']]);
  });

  it('starts with the term the list already has, and can be emptied', () => {
    const { element, input, type, searched } = show('bruno');
    expect(input.value).toBe('bruno');
    vi.advanceTimersByTime(1000);
    expect(searched).not.toHaveBeenCalled();

    type('brunos');
    element.querySelector<HTMLElement>('[aria-label="Clear search"]')!.click();
    vi.advanceTimersByTime(400);
    expect(searched.mock.calls).toEqual([['']]);
  });

  it('follows when the page clears the filters, and leaves alone what is being typed', () => {
    const { input, type, searched, setTerm } = show();
    type('bruno ');
    vi.advanceTimersByTime(400);
    type('bruno k');
    setTerm('bruno'); // the page has taken the first term
    expect(input.value).toBe('bruno k');
    vi.advanceTimersByTime(400);

    setTerm('bruno k');
    setTerm('');
    expect(input.value).toBe('');
    vi.advanceTimersByTime(400);
    expect(searched.mock.calls).toEqual([['bruno '], ['bruno k']]);
  });
});
