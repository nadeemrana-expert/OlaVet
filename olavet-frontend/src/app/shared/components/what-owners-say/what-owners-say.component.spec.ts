import { TestBed } from '@angular/core/testing';
import { press, textOf } from '../../../../testing';
import { Review } from '../../../core/models';
import { WhatOwnersSayComponent } from './what-owners-say.component';

describe('WhatOwnersSayComponent', () => {
  const review = (reviewId: number, comments?: string): Review => ({
    reviewId,
    rating: 5,
    comments,
    reviewDateTime: '2026-12-01T05:00:00Z',
    ownerName: 'Asad Dar',
  });
  const render = (reviews: Review[]) => {
    const fixture = TestBed.createComponent(WhatOwnersSayComponent);
    fixture.componentRef.setInput('reviews', reviews);
    fixture.detectChanges();
    return fixture;
  };

  it('shows the latest five with words, and all of them on request', () => {
    const fixture = render([review(1), ...[2, 3, 4, 5, 6, 7].map((id) => review(id, `No. ${id}`))]);
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('li')).toHaveLength(5);
    expect(textOf(element)).toContain('No. 2');
    press(element, 'Show all 7 reviews');
    fixture.detectChanges();
    expect(element.querySelectorAll('li')).toHaveLength(7);
    expect(element.querySelector('button')).toBeNull();
  });

  it('says when there are stars but no words', () => {
    const text = textOf(render([review(1)]).nativeElement);
    expect(text).toContain('Nobody has written anything yet, only given stars.');
    expect(text).toContain('Show all 1 review');
  });
});
