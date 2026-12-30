import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TitleStrategy, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PageTitleStrategy, pageTitle } from './page-title.strategy';

const pet = signal<string | undefined>(undefined);

@Component({ changeDetection: ChangeDetectionStrategy.OnPush, template: '' })
class PetPage {
  constructor() {
    pageTitle(pet);
  }
}
@Component({ changeDetection: ChangeDetectionStrategy.OnPush, template: '' })
class OtherPage {}

describe('page titles', () => {
  it("are the route's, until the page knows what it is about", async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'pet', title: 'Pet', component: PetPage },
          { path: 'pets', title: 'Pets', component: OtherPage },
          { path: 'plain', component: OtherPage },
        ]),
        { provide: TitleStrategy, useExisting: PageTitleStrategy },
      ],
    });
    const harness = await RouterTestingHarness.create('/pet');
    expect(document.title).toBe('Pet, OlaVet');

    pet.set('Bruno');
    await harness.fixture.whenStable();
    expect(document.title).toBe('Bruno, OlaVet');
    await harness.navigateByUrl('/pet?tab=records');
    expect(document.title).toBe('Bruno, OlaVet');

    await harness.navigateByUrl('/pets');
    expect(document.title).toBe('Pets, OlaVet');
    await harness.navigateByUrl('/plain');
    expect(document.title).toBe('OlaVet');
  });
});
