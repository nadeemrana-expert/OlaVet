import { plural } from './pipes/plural.pipe';

/**
 * For showing a name or an address: browsers may end a line after any hyphen, which tears "Omega-3" and "8-C Block"
 * apart. A word joiner, which nobody sees, keeps them whole.
 */
export const unbroken = (text: string): string => text.replace(/-(?=\w)/g, '-\u2060');

/** For showing an address: lines end after a comma, not inside "5 Street 12". Only a long part may still wrap. */
export const address = (text: string | undefined): string =>
  unbroken(text ?? '')
    .split(', ')
    .map((part) => (part.length > 22 ? part : part.replaceAll(' ', '\u00a0')))
    .join(', ');

/** "340 kB", "1.2 MB", with a space that keeps them together. */
export function fileSize(bytes: number): string {
  const mb = bytes / 1024 / 1024;
  return mb < 1
    ? `${Math.max(1, Math.round(bytes / 1024))}\u00a0kB`
    : `${Number(mb.toFixed(1))}\u00a0MB`;
}

/** "4 hours", "24 hours", and "3 days" rather than 72 hours. */
export const inPeoplesTime = (hours: number): string =>
  hours > 24 && hours % 24 === 0 ? plural(hours / 24, 'day') : plural(hours, 'hour');
