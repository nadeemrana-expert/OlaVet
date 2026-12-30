/** Coat colours by the words owners use for them. A pair is a main colour and a patch of a second. */
const COATS: Record<string, [string, string?]> = {
  black: ['#2f3437'],
  white: ['#f4efe4'],
  cream: ['#efdcb4'],
  gold: ['#dfae5f'],
  golden: ['#dfae5f'],
  yellow: ['#e8c766'],
  fawn: ['#d8b27f'],
  tan: ['#c08a52'],
  apricot: ['#e3a667'],
  orange: ['#dc8a41'],
  ginger: ['#dc8a41'],
  red: ['#b9623a'],
  rust: ['#a5562b'],
  brown: ['#8a5a3a'],
  chocolate: ['#6b4128'],
  liver: ['#7b4a32'],
  sable: ['#6a5139'],
  seal: ['#efe3cd', '#4a382d'],
  tabby: ['#a58b6a', '#6e5840'],
  brindle: ['#8b6f52', '#4a382d'],
  grey: ['#929da2'],
  gray: ['#929da2'],
  silver: ['#b8c0c3'],
  smoke: ['#6f7a80'],
  blue: ['#8597a6'],
  green: ['#74a55f'],
  harlequin: ['#f4efe4', '#2f3437'],
  tricolour: ['#2f3437', '#f4efe4'],
  tricolor: ['#2f3437', '#f4efe4'],
  calico: ['#f4efe4', '#dc8a41'],
  tortoiseshell: ['#3a322c', '#c9793a'],
};

export interface Coat {
  main: string;
  patch: string;
  /** Dark or light, whichever shows on the main colour. */
  ink: string;
}

/** A coat from an owner's words ("Black and tan"); null when none of them is a colour we know. */
export function coatFrom(description: string | null | undefined): Coat | null {
  const found = (description ?? '')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((word) => word in COATS)
    .map((word) => COATS[word]);
  if (!found.length) return null;

  const [main, ownPatch] = found[0];
  const patch = ownPatch ?? found[1]?.[0] ?? main;
  const light = luminance(main);
  const whiteShowsBetter = 1.05 / (light + 0.05) > (light + 0.05) / (luminance(INK) + 0.05);
  return { main, patch, ink: whiteShowsBetter ? '#ffffff' : INK };
}

const INK = '#152022';

/** Relative luminance, as WCAG measures contrast with it. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
