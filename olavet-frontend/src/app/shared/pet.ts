import { Pet } from '../core/models';
import { clinicDay } from './clinic-time';
import { plural } from './pipes/plural.pipe';

/** "4 years", "5 months" for a young one; empty when nobody knows its date of birth. */
export function petAge({ dateOfBirth }: Pick<Pet, 'dateOfBirth'>, today = clinicDay()): string {
  if (!dateOfBirth) return '';
  const [year, month, day] = dateOfBirth.split('-').map(Number);
  const [thisYear, thisMonth, thisDay] = today.split('-').map(Number);
  const months = (thisYear - year) * 12 + thisMonth - month - (thisDay < day ? 1 : 0);
  if (months >= 12) return plural(Math.floor(months / 12), 'year');
  return months >= 1 ? plural(months, 'month') : 'under a month';
}

type Facts = Pick<Pet, 'species' | 'breed' | 'gender' | 'dateOfBirth' | 'petWeight'>;

/** "German Shepherd, female, 4 years, 31 kg": what is known, in the order people say it. */
export const petFacts = (pet: Facts, today?: string): string =>
  [
    pet.breed || pet.species,
    pet.gender?.toLowerCase(),
    petAge(pet, today),
    pet.petWeight && `${pet.petWeight}\u00a0kg`,
  ]
    .filter(Boolean)
    .join(', ');

/** For staff, who may not know every breed: "Bird, Sun conure, male, 3 years". */
export const patientFacts = (pet: Facts, today?: string): string =>
  (pet.breed ? `${pet.species}, ` : '') + petFacts(pet, today);
