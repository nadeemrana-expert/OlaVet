import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { pageOf, textOf } from '../../../../testing';
import { Finders, petOption } from './finders';
import { PickerComponent, PickerOption } from './picker.component';

const pet = (petId: number, name: string, breed: string) =>
  ({ petId, name, breed, species: 'Dog', ownerName: 'Ann Owner', petOwnerId: 4 }) as Parameters<
    typeof petOption
  >[0];
const pets = [pet(1, 'Bruno', 'Beagle'), pet(2, 'Bella', 'Boxer'), pet(3, 'Balu', 'Husky')];

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, PickerComponent],
  template: `
    <label for="pet">Pet</label>
    <app-picker inputId="pet" [formControl]="control" [find]="find.pets" />
  `,
})
class HostComponent {
  readonly find = inject(Finders);
  readonly control = new FormControl<PickerOption | null>(null, Validators.required);
}

describe('PickerComponent', () => {
  beforeEach(() =>
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
    }),
  );
  afterEach(() => vi.useRealTimers());

  function open() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const field = element.querySelector('input')!;
    const settle = () => {
      fixture.detectChanges(); // the text reaches the timer,
      vi.advanceTimersByTime(300);
      fixture.detectChanges(); // and then the search
    };
    return {
      control: fixture.componentInstance.control,
      field,
      http,
      settle,
      element,
      /** What the list shows. */
      matches: () => [...element.querySelectorAll('li')].map(textOf),
      type: (text: string) => {
        field.value = text;
        field.dispatchEvent(new Event('input'));
        settle();
      },
      key: (key: string) => {
        const event = new KeyboardEvent('keydown', { key, cancelable: true });
        field.dispatchEvent(event);
        fixture.detectChanges();
        return event;
      },
      /** Answers the one open search, and says what it looked for. */
      answer: (found: typeof pets) => {
        const request = http.expectOne((r) => r.url === '/api/pets');
        request.flush(pageOf(found));
        fixture.detectChanges();
        return request.request.params.get('search');
      },
    };
  }

  it('offers the first few when someone comes to it, and searches as they type', () => {
    const page = open();
    page.http.verify(); // nothing before that
    page.field.dispatchEvent(new Event('focus'));
    page.settle();
    expect(page.answer(pets)).toBeNull();
    expect(page.matches()).toEqual([
      'Bruno Beagle, of Ann Owner',
      'Bella Boxer, of Ann Owner',
      'Balu Husky, of Ann Owner',
    ]);

    page.type('be');
    expect(page.answer(pets.slice(0, 2))).toBe('be');
    expect(page.matches()).toHaveLength(2);
    page.type('zz');
    page.answer([]);
    expect(page.matches()).toEqual(['Nothing found']);
  });

  it('is worked with the keyboard: arrows, Enter, Escape', () => {
    const page = open();
    page.field.dispatchEvent(new Event('focus'));
    page.settle();
    page.answer(pets);
    page.key('ArrowDown');
    expect(page.field.getAttribute('aria-activedescendant')).toBe('pet-1');
    expect(textOf(page.element.querySelector('[aria-selected=true]'))).toContain('Bella');

    expect(page.key('Enter').defaultPrevented).toBe(true); // doesn't submit the form
    expect(page.control.value).toMatchObject({ id: 2, name: 'Bella', item: { petOwnerId: 4 } });
    expect(page.field.value).toBe('Bella');
    expect(page.element.querySelector('ul')).toBeNull();
    expect(textOf(page.element.querySelector('.hint'))).toBe('Boxer, of Ann Owner');
    expect(page.key('Enter').defaultPrevented).toBe(false); // now it may
  });

  it('forgets the choice when the name is changed, and says so once it was left', () => {
    const page = open();
    page.control.setValue(petOption(pets[0]));
    page.settle();
    expect(page.field.value).toBe('Bruno');

    page.type('Brun');
    expect(page.control.value).toBeNull();
    page.field.dispatchEvent(new Event('blur'));
    page.settle();
    expect(page.control.touched && page.control.hasError('required')).toBe(true);
    expect(page.field.value).toBe('Brun');
  });

  it('takes a match that is pressed', () => {
    const page = open();
    page.field.dispatchEvent(new Event('focus'));
    page.settle();
    page.answer(pets);
    page.element.querySelectorAll<HTMLElement>('li')[2].click();
    page.settle();
    expect(page.control.value?.name).toBe('Balu');
  });
});
