import { Pipe, PipeTransform } from '@angular/core';

/** "1 visit", "3 visits"; a third argument for words that change otherwise: "2 pharmacies". */
export const plural = (count: number, one: string, many = `${one}s`): string =>
  `${count.toLocaleString('en')}\u00a0${count === 1 ? one : many}`;

@Pipe({ name: 'plural' })
export class PluralPipe implements PipeTransform {
  transform = plural;
}
