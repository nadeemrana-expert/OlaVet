import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { textOf } from '../../../../testing';
import { ReviewRowsComponent } from './review-rows.component';

describe('ReviewRowsComponent', () => {
  function show(inputs: Record<string, unknown> = {}) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(ReviewRowsComponent);
    fixture.componentRef.setInput('reviews', [
      {
        reviewId: 1,
        rating: 4,
        comments: 'Kind and quick.',
        reviewDateTime: new Date().toISOString(),
        ownerName: 'Ann Owner',
        reviewType: 'Store',
        entityId: 2,
        entityName: 'PetCare Pharmacy',
      },
    ]);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the comment, who wrote it and when', () => {
    const element = show();
    expect(element.querySelector('[role=img]')!.getAttribute('aria-label')).toBe(
      '4 out of 5 stars',
    );
    expect(textOf(element.querySelector('p'))).toBe('Kind and quick.');
    expect(textOf(element.querySelector('.head small'))).toBe('Today');
    expect(textOf(element.querySelector('li > small'))).toBe('Ann Owner');
  });

  it('says whom it is about where that is not obvious', () => {
    const element = show({ about: true });
    expect(textOf(element.querySelector('li > small'))).toBe('Ann Owner about PetCare Pharmacy');
    expect(element.querySelector('a')!.getAttribute('href')).toBe('/stores/2');
  });

  it('does not tell readers who they are', () => {
    const said = (inputs: object) =>
      textOf(show(inputs as Record<string, unknown>).querySelector('li > small'));
    expect(said({ byReader: true, about: true })).toBe('About PetCare Pharmacy');
  });
});
