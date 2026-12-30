import { WalletComponent } from './wallet.component';
import { TestPage, pageOf } from '../../../testing';

describe('WalletComponent', () => {
  const open = async (at = '/wallet') => {
    const page = await TestPage.open(WalletComponent, {
      role: 'PetOwner',
      session: { petOwnerId: 7 },
      at,
    });
    await page.answer('/petowners/7', { petOwnerId: 7, ownerName: 'Ann', wallet: 10300 });
    return page;
  };
  const lines = '/petowners/7/wallet-transactions';
  const refund = {
    walletTransactionId: 1,
    type: 'Refund',
    amount: 500,
    balanceAfter: 10300,
    reference: 'Visit cancelled',
    createdAt: '2026-01-01T00:00:00Z',
  };

  it("shows the owner's own balance and movements, and how to add money", async () => {
    const page = await open();
    await page.answer(lines, pageOf([refund]));
    expect(page.text).toContain('Balance Rs 10,300');
    expect(page.text).toContain('cash at reception or by bank transfer');
    expect(page.text).toContain('Visit cancelled');
    expect(page.text).toMatch(/\+ ?Rs 500/);
  });

  it('opens at the page in the address', async () => {
    const page = await open('/wallet?page=2');
    expect(await page.answer(lines, pageOf([refund]))).toEqual({ page: '2', pageSize: '20' });
  });

  it('says so when nothing has moved yet', async () => {
    const page = await open();
    await page.answer(lines, pageOf([]));
    expect(page.text).toContain('Nothing yet');
  });
});
