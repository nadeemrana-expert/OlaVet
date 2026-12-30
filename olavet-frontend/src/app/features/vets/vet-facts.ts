import { Vet } from '../../core/models';
import { plural } from '../../shared/pipes/plural.pipe';

/** "Surgery, 12 years": what a vet is good at, and for how long. */
export const vetFacts = (vet: Vet): string =>
  [vet.specialization, vet.yearsOfExperience && plural(vet.yearsOfExperience, 'year')]
    .filter(Boolean)
    .join(', ');
