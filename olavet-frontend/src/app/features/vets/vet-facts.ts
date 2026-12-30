import { Vet } from '../../core/models';
import { plural } from '../../shared/pipes/plural.pipe';

/** "Surgery, 12 years' experience": what a vet is good at, and for how long. */
export const vetFacts = ({ specialization, yearsOfExperience: years }: Vet): string =>
  [
    specialization,
    years && unwrapped(`${plural(years, 'year')}${years === 1 ? "'s" : "'"} experience`),
  ]
    .filter(Boolean)
    .join(', ');

const unwrapped = (text: string): string => text.replaceAll(' ', '\u00a0');
