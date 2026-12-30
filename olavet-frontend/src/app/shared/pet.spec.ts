import { plain } from '../../testing';
import { patientFacts, petAge, petFacts } from './pet';

const today = '2026-12-30';

describe('petAge', () => {
  it('counts full years, and months for the young', () => {
    const born = (dateOfBirth: string) => plain(petAge({ dateOfBirth }, today));
    expect(born('2022-12-30')).toBe('4 years');
    expect(born('2022-12-31')).toBe('3 years');
    expect(born('2025-12-01')).toBe('1 year');
    expect(born('2026-07-15')).toBe('5 months');
    expect(born('2026-12-10')).toBe('under a month');
    expect(petAge({}, today)).toBe('');
  });
});

describe('petFacts', () => {
  it('says what is known about a pet', () => {
    const pet = { species: 'Dog', breed: 'Beagle', gender: 'Female', dateOfBirth: '2022-05-01' };
    expect(plain(petFacts(pet, today))).toBe('Beagle, female, 4 years');
    expect(plain(petFacts({ ...pet, petWeight: 11.5 }, today))).toBe(
      'Beagle, female, 4 years, 11.5 kg',
    );
    expect(petFacts({ species: 'Bird' }, today)).toBe('Bird');
  });

  it('names the species too for staff, who may not know the breed', () => {
    expect(patientFacts({ species: 'Bird', breed: 'Sun conure' }, today)).toBe('Bird, Sun conure');
    expect(patientFacts({ species: 'Bird' }, today)).toBe('Bird');
  });
});
