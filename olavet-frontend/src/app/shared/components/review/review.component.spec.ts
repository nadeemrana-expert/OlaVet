import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ReviewComponent } from './review.component';
import { Review } from '../../../core/models';
import { TestPage } from '../../../../testing';

const written: Review = {
  reviewId: 1,
  rating: 4,
  comments: 'Very patient.',
  reviewDateTime: '2026-12-20T10:00:00Z',
  ownerName: 'Ann Owner',
};

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReviewComponent],
  template: `<app-review of="vet" [id]="7" [review]="null" about="Dr. Khan" />`,
})
class UnreviewedComponent {}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReviewComponent],
  template: `<app-review of="order" [id]="5" [review]="review" about="Care Pharmacy" />`,
})
class ReviewedComponent {
  protected readonly review = written;
}

const type = (page: TestPage, text: string) => {
  const field = page.screen.querySelector('textarea')!;
  field.value = text;
  field.dispatchEvent(new Event('input'));
};
const chooseStars = async (page: TestPage, stars: number) => {
  page.screen.querySelectorAll<HTMLInputElement>('input[type=radio]')[stars - 1].click();
  await page.settle();
};

describe('ReviewComponent', () => {
  it('asks for stars first, then offers a comment, and sends both', async () => {
    const page = await TestPage.open(UnreviewedComponent, { role: 'PetOwner' });
    expect(page.all('label')).toEqual([
      '1 star ☆',
      '2 stars ☆',
      '3 stars ☆',
      '4 stars ☆',
      '5 stars ☆',
    ]);
    expect(page.text).not.toContain('Send the review');

    await chooseStars(page, 4);
    expect(page.text).toContain('Shown with your name on the page of Dr. Khan.');
    type(page, '  Very patient. ');
    await page.press('Send the review');
    const sent = page.request('/appointments/vet/7/review');
    expect(sent.request.method).toBe('POST');
    expect(sent.request.body).toEqual({ rating: 4, comments: 'Very patient.' });
    sent.flush(written);
    await page.settle();
    expect(page.text).toContain('Your review');
    expect(page.text).toContain('Very patient.');
  });

  it('keeps what was typed when sending fails', async () => {
    const page = await TestPage.open(UnreviewedComponent, { role: 'PetOwner' });
    await chooseStars(page, 2);
    type(page, 'We waited an hour.');
    await page.press('Send the review');
    await page.fail('/appointments/vet/7/review');
    expect(page.screen.querySelector('textarea')!.value).toBe('We waited an hour.');
  });

  it('changes a review', async () => {
    const page = await TestPage.open(ReviewedComponent, { role: 'PetOwner' });
    await page.press('Change');
    await chooseStars(page, 5);
    type(page, '');
    await page.press('Save');
    const sent = page.request('/orders/5/review');
    expect(sent.request.method).toBe('PUT');
    expect(sent.request.body).toEqual({ rating: 5, comments: undefined });
    sent.flush({ ...written, rating: 5, comments: undefined });
    await page.settle();
    expect(page.screen.querySelector('[role=img]')!.getAttribute('aria-label')).toBe(
      '5 out of 5 stars',
    );
  });

  it('deletes a review after asking, and offers to write a new one', async () => {
    const page = await TestPage.open(ReviewedComponent, { role: 'PetOwner' });
    await page.press('Delete');
    expect(page.text).toContain('It disappears from the page of Care Pharmacy.');
    await page.press('Delete', page.screen.querySelector('dialog')!);
    const sent = page.request('/orders/5/review');
    expect(sent.request.method).toBe('DELETE');
    sent.flush(null);
    await page.settle();
    expect(page.text).toContain('How was it?');
  });

  it('is only to be read for everyone else', async () => {
    const page = await TestPage.open(ReviewedComponent, { role: 'StoreManager' });
    expect(page.text).toContain('Ann Owner');
    expect(page.all('button')).toEqual([]);
  });
});
