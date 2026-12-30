import { TestBed } from '@angular/core/testing';
import { textOf } from '../../../../testing';
import { WalletTransaction } from '../../../core/models';
import { WalletRowsComponent } from './wallet-rows.component';

const line = (more: Partial<WalletTransaction>): WalletTransaction => ({
  walletTransactionId: 1,
  type: 'Payment',
  amount: -2500,
  balanceAfter: 7500,
  reference: 'Vet visit: Bruno with Dr. Sana Malik, 12 Jan 2026',
  createdAt: '2026-01-10T05:00:00Z',
  ...more,
});

describe('WalletRowsComponent', () => {
  it('reads as a bank statement, with a sign on what came in', async () => {
    const fixture = TestBed.createComponent(WalletRowsComponent);
    fixture.componentRef.setInput('lines', [
      line({}),
      line({ walletTransactionId: 2, type: 'TopUp', amount: 10000, reference: null }),
    ]);
    await fixture.whenStable();

    const rows = [...(fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr')];
    expect(rows.map((row) => [...row.querySelectorAll('.what, .num')].map(textOf))).toEqual([
      ['Vet visit: Bruno with Dr. Sana Malik, 12 Jan 2026', '−PKR 2,500', 'Balance PKR 7,500'],
      ['Top-up', '+PKR 10,000', 'Balance PKR 7,500'],
    ]);
  });
});
