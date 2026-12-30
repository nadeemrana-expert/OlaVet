/**
 * For showing a name or an address: browsers may end a line after any hyphen, which tears "Omega-3" and "8-C Block"
 * apart. A word joiner, which nobody sees, keeps them whole.
 */
export const unbroken = (text: string): string => text.replace(/-(?=\w)/g, '-\u2060');

/** "340 kB", "1.2 MB", with a space that keeps them together. */
export function fileSize(bytes: number): string {
  const mb = bytes / 1024 / 1024;
  return mb < 1
    ? `${Math.max(1, Math.round(bytes / 1024))}\u00a0kB`
    : `${Number(mb.toFixed(1))}\u00a0MB`;
}
