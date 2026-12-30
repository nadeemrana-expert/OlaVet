import { Vet } from '../../core/models';
import { plural } from '../../shared/pipes/plural.pipe';

/** "Surgery, 12 years' experience": what a vet is good at, and for how long. */
export const vetFacts = ({ specialization, yearsOfExperience: years }: Vet): string =>
  [specialization, years && `${plural(years, 'year')}${years === 1 ? "'s" : "'"} experience`]
    .filter(Boolean)
    .join(', ');
