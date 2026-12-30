import { ReviewListComponent } from './review-list.component';
import { AuthResponse, Review } from '../../../core/models';
import { TestPage, pageOf } from '../../../../testing';

const review: Review = {
  reviewId: 4,
  rating: 5,
  comments: 'Gentle hands.',
  reviewDateTime: '2026-12-01T10:00:00Z',
  ownerName: 'Ann Owner',
  reviewType: 'Vet',
  entityId: 2,
  entityName: 'Dr. Khan',
};

describe('ReviewListComponent', () => {
  const open = async (role: string, session: Partial<AuthResponse>, reviews: Review[]) => {
    const page = await TestPage.open(ReviewListComponent, { role, session, at: '/reviews' });
    expect(await page.answer('/dashboard/recent-reviews', reviews)).toEqual({ count: '50' });
    return page;
  };

  it('takes an owner to the visit they reviewed, to change it there', async () => {
    const page = await open('PetOwner', { petOwnerId: 8 }, [review]);
    expect(page.all('h1')).toEqual(['Your reviews']);
    expect(page.text).toContain('About Dr. Khan');
    await page.press('Change');
    expect(
      await page.answer(
        '/appointments/vet',
        pageOf([{ vetAppointmentId: 11 }, { vetAppointmentId: 12 }]),
      ),
    ).toEqual({ status: 'Completed', vetId: '2', pageSize: '100' });
    await page.answer('/appointments/vet/11', { vetAppointmentId: 11, review: null });
    await page.answer('/appointments/vet/12', { vetAppointmentId: 12, review: { reviewId: 4 } });
    expect(page.url).toBe('/appointments/12');
  });

  it('looks for an order only at the pharmacy it is about, and else leads to the history', async () => {
    const page = await open('PetOwner', { petOwnerId: 8 }, [
      { ...review, reviewType: 'Store', entityId: 3, entityName: 'Care Pharmacy' },
    ]);
    await page.press('Change');
    await page.answer(
      '/orders',
      pageOf([
        { medicineOrderId: 5, store: { storeId: 9 } },
        { medicineOrderId: 6, store: { storeId: 3 } },
      ]),
    );
    await page.answer('/orders/6', { medicineOrderId: 6, review: null });
    expect(page.url).toBe('/orders?when=history');
  });

  it('gives a vet the average, and nothing to change', async () => {
    const page = await open('Vet', { vetId: 2 }, [review]);
    await page.answer('/vets/2', { vetId: 2, averageRating: 4.66, reviewCount: 12 });
    expect(page.text).toContain('4.7 out of 5, 12 reviews');
    expect(page.text).toContain('Ann Owner');
    expect(page.text).not.toContain('Dr. Khan');
    expect(page.all('button')).toEqual([]);
  });

  it('tells an admin who wrote about whom', async () => {
    const page = await open('Admin', {}, [review]);
    expect(page.text).toContain('Ann Owner about Dr. Khan');
  });

  it('says how to write the first one', async () => {
    const page = await open('PetOwner', { petOwnerId: 8 }, []);
    expect(page.text).toContain('you can review it on its page');
  });
});
