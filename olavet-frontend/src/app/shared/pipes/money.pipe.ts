import { Pipe, PipeTransform } from '@angular/core';

/** Amounts are Pakistani rupees: "PKR 2,500", with decimals only when there are any ("PKR 1,234.50"). */
export function formatMoney(amount: number): string {
  const digits = Number.isInteger(amount) ? 0 : 2;
  const text = Math.abs(amount).toLocaleString('en', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  // Non-breaking space, so an amount never splits over two lines.
  return `${amount < 0 ? '−' : ''}PKR\u00a0${text}`;
}

/** The one way the app shows money. Empty for null, e.g. a balance the API withholds. */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(amount: number | null | undefined): string {
    return amount === null || amount === undefined ? '' : formatMoney(amount);
  }
}
