import { coatFrom } from './coat';

describe('coatFrom', () => {
  it('takes the first colour as the coat and the second as its patch', () => {
    const coat = coatFrom('Black and tan');
    expect(coat).toEqual({ main: '#2f3437', patch: '#c08a52', ink: '#ffffff' });
    expect(coatFrom('Smoke grey')).toEqual({ main: '#6f7a80', patch: '#929da2', ink: '#ffffff' });
  });

  it('uses dark ink on a light coat, and one colour for a plain one', () => {
    expect(coatFrom('White')).toEqual({ main: '#f4efe4', patch: '#f4efe4', ink: '#152022' });
  });

  it('gives up on words it does not know', () => {
    expect(coatFrom('Sparkly')).toBeNull();
    expect(coatFrom(undefined)).toBeNull();
  });
});
