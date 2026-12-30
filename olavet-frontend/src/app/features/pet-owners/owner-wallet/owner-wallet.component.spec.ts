import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PetOwner } from '../../../core/models';
import { press, textOf } from '../../../../testing';
import { OwnerWalletComponent } from './owner-wallet.component';

const URL = '/api/petowners/3/add-funds';

describe('OwnerWalletComponent', () => {
  async function open() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(OwnerWalletComponent);
    fixture.componentRef.setInput('owner', {
      petOwnerId: 3,
      ownerName: 'Mahnoor Khan',
      wallet: 1000,
    } as PetOwner);
    const element = fixture.nativeElement as HTMLElement;
    const settle = () => fixture.whenStable();
    const pressed = async (text: string) => {
      press(element, text);
      await settle();
    };
    const choose = async (text: string) => {
      const tiles = [...element.querySelectorAll<HTMLElement>('.choice')];
      tiles
        .find((c) => textOf(c) === text)!
        .querySelector('input')!
        .click();
      await settle();
    };
    const type = async (id: string, value: string) => {
      const input = element.querySelector<HTMLInputElement>('#' + id)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await settle();
    };
    const errors = () => [...element.querySelectorAll('.error')].map(textOf);
    await settle();
    await pressed('Top up');
    return {
      element,
      http: TestBed.inject(HttpTestingController),
      settle,
      pressed,
      choose,
      type,
      errors,
    };
  }

  it('sends nothing without an amount it can add and a way it was paid', async () => {
    const { http, pressed, type, errors } = await open();
    await pressed('Add money');
    expect(errors()).toEqual(['Enter an amount from 1 to 1,000,000', 'Choose one']);
    await type('amount', '2500000');
    expect(errors()[0]).toBe('Enter an amount from 1 to 1,000,000');
    http.verify();
  });

  it('adds one of the usual amounts, in the words of the ledger', async () => {
    const { element, http, settle, pressed, choose } = await open();
    await choose('5,000');
    await choose('Cash at reception');
    await pressed('Add Rs 5,000');
    const request = http.expectOne(URL);
    expect(request.request.body).toEqual({ amount: 5000, reference: 'cash at reception' });
    request.flush({ wallet: 6000 });
    await settle();
    expect(textOf(element)).toBe('Wallet Rs 6,000 Top up');
  });

  it('takes another way in words, and keeps them when it fails', async () => {
    const { element, http, settle, pressed, choose, type, errors } = await open();
    await type('amount', '750');
    await choose('Other');
    await type('words', '  ');
    await pressed('Add Rs 750');
    expect(errors()).toEqual(['Say how it was paid']);

    await type('words', ' cheque 1204 ');
    await pressed('Add Rs 750');
    const request = http.expectOne(URL);
    expect(request.request.body).toEqual({ amount: 750, reference: 'cheque 1204' });
    request.flush(null, { status: 500, statusText: 'Error' });
    await settle();
    expect(element.querySelector<HTMLInputElement>('#words')!.value).toBe(' cheque 1204 ');
    expect(textOf(element)).toContain('Rs 1,000');
    await pressed('Add Rs 750'); // and it can be tried again
    http.expectOne(URL);
  });
});
