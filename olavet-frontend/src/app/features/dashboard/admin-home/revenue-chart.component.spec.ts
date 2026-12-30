import { TestBed } from '@angular/core/testing';
import { textOf } from '../../../../testing';
import { RevenueChartComponent, scaleFor } from './revenue-chart.component';

describe('scaleFor', () => {
  it('goes up in round steps to just above the largest value', () => {
    expect(scaleFor(43_500)).toEqual([0, 20_000, 40_000, 60_000]);
    expect(scaleFor(9_000)).toEqual([0, 5_000, 10_000]);
    expect(scaleFor(80_000)).toEqual([0, 20_000, 40_000, 60_000, 80_000]);
  });

  it('still has a scale when nothing came in', () => {
    expect(scaleFor(0).length).toBeGreaterThan(1);
  });
});

describe('RevenueChartComponent', () => {
  const day = (date: string, vetRevenue: number, labRevenue: number) => ({
    date,
    vetRevenue,
    labRevenue,
    storeRevenue: 0,
    totalRevenue: vetRevenue + labRevenue,
  });

  it('draws each day to scale, and splits up the one pointed at', async () => {
    const fixture = TestBed.createComponent(RevenueChartComponent);
    fixture.componentRef.setInput('days', [
      day('2026-12-29', 5_000, 0),
      day('2026-12-30', 6_000, 4_000),
    ]);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const bars = [...element.querySelectorAll<HTMLElement>('.bar')].map((b) => b.style.height);
    expect(bars).toEqual(['50%', '100%']);
    expect(element.querySelector('.split')).toBeNull();

    element.querySelectorAll('.day')[1].dispatchEvent(new Event('pointerenter'));
    await fixture.whenStable();
    expect(textOf(element.querySelector('.split'))).toBe(
      'Wed 30 Dec PKR 10,000 Vet visits PKR 6,000 Lab tests PKR 4,000 Pharmacy PKR 0',
    );
  });
});
