import { getSelectValue } from './select';

describe('getSelectValue', () => {
  test('returns the value Select passes as a string', () => {
    expect(getSelectValue('structure-2')).toBe('structure-2');
  });

  test('returns the value of an option object', () => {
    expect(
      getSelectValue({ value: 'structure-2', label: 'Lycée Camille Claudel' }),
    ).toBe('structure-2');
  });
});
