/**
 * For showing a name or an address: browsers may end a line after any hyphen, which tears "Omega-3" and "8-C Block"
 * apart. A word joiner, which nobody sees, keeps them whole.
 */
export const unbroken = (text: string): string => text.replace(/-(?=\w)/g, '-\u2060');
