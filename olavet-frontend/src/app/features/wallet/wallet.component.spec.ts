import { TestBed } from '@angular/core/testing';
import { DEFAULT_CURRENCY_CODE } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { WalletComponent } from './wallet.component';
import { AuthService } from '../../core/services/auth.service';

describe('WalletComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [WalletComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: DEFAULT_CURRENCY_CODE, useValue: 'PKR' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).login({ email: 'a@b.test', password: 'x' }).subscribe();
    http
      .expectOne('/api/auth/login')
      .flush({ accessToken: 't', roles: ['PetOwner'], permissions: [], petOwnerId: 7 });
  });

  afterEach(() => http.verify());

  it("shows the owner's own balance and movements", async () => {
    const fixture = TestBed.createComponent(WalletComponent);
    await fixture.whenStable();
    http.expectOne('/api/petowners/7').flush({ petOwnerId: 7, ownerName: 'Ann', wallet: 10300 });
    http.expectOne('/api/petowners/7/payment-summary').flush({
      totalVetPayments: 2500,
      totalLabPayments: 0,
      totalStorePayments: 0,
      grandTotal: 2500,
      totalTransactions: 1,
    });
    http
      .expectOne((r) => r.url === '/api/petowners/7/wallet-transactions')
      .flush({
        items: [
          {
            walletTransactionId: 1,
            type: 'Refund',
            amount: 500,
            balanceAfter: 10300,
            reference: 'Visit cancelled',
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
        totalCount: 1,
        page: 1,
        pageSize: 20,
        totalPages: 1,
      });
    await fixture.whenStable();

    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('10,300');
    expect(text).toContain('Visit cancelled');
    expect(text).toContain('+PKR');
  });
});
