import { Pipe, PipeTransform } from '@angular/core';

/** Amounts are Pakistani rupees, as price tags write them: "Rs 2,500", and "Rs 1,234.50" only when there are paisa. */
export function formatMoney(amount: number): string {
  const digits = Number.isInteger(amount) ? 0 : 2;
  const text = Math.abs(amount).toLocaleString('en', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  // Non-breaking space, so an amount never splits over two lines.
  return `${amount < 0 ? '−' : ''}Rs\u00a0${text}`;
}

/** To whole paisa: 0.1 + 0.2 is not 0.3 here, and the API compares amounts exactly. */
export const roundMoney = (amount: number): number => Math.round(amount * 100) / 100;

/** The one way the app shows money. Empty for null, e.g. a balance the API withholds. */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(amount: number | null | undefined): string {
    return amount === null || amount === undefined ? '' : formatMoney(amount);
  }
}
