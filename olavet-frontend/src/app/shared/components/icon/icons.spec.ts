import { ICONS } from './icons';

/** How many numbers each path command takes. */
const ARGS: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

function numbers(command: string, text: string): number[] {
  const result: number[] = [];
  let rest = text.trim();
  while (rest) {
    // An arc's two flags are single digits, and may run into what follows ("0 01.5 3").
    const isFlag = command === 'a' && [3, 4].includes(result.length % 7);
    const next = (isFlag ? /^[01]/ : /^-?(?:\d+\.?\d*|\.\d+)/).exec(rest)![0];
    result.push(Number(next));
    rest = rest.slice(next.length).replace(/^[\s,]+/, '');
  }
  return result;
}

/** The points a path passes through, following relative and repeated commands as a browser does. */
function points(path: string): [number, number][] {
  const result: [number, number][] = [];
  let [x, y, startX, startY] = [0, 0, 0, 0];
  for (const [, letter, text] of path.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const command = letter.toLowerCase();
    const relative = letter === command;
    if (command === 'z') {
      [x, y] = [startX, startY];
      continue;
    }
    const all = numbers(command, text);
    for (let i = 0; i < all.length; i += ARGS[command]) {
      const args = all.slice(i, i + ARGS[command]);
      if (command === 'h') x = args[0] + (relative ? x : 0);
      else if (command === 'v') y = args[0] + (relative ? y : 0);
      else {
        const [toX, toY] = args.slice(-2);
        [x, y] = relative ? [x + toX, y + toY] : [toX, toY];
      }
      if (command === 'm' && i === 0) [startX, startY] = [x, y];
      result.push([x, y]);
    }
  }
  return result;
}

const outside = (paths: readonly string[]) =>
  paths.flatMap(points).filter(([x, y]) => Math.min(x, y) < 0 || Math.max(x, y) > 24);

describe('icons', () => {
  it.each(Object.entries(ICONS))('%s stays inside its 24 x 24 box', (_name, paths) => {
    expect(outside(paths)).toEqual([]);
  });

  // Making a leading "m" absolute once bent 22 icons, because every point after it became absolute too.
  it('would notice a path whose first move was made absolute', () => {
    const [chevron] = ICONS.down;
    expect(chevron[0]).toBe('m');
    expect(outside(['M' + chevron.slice(1)])).not.toEqual([]);
  });
});
