import { fillIndexedPlaceholders } from './placeholders';

describe('fillIndexedPlaceholders', () => {
  test('fills every occurrence of each placeholder', () => {
    expect(
      fillIndexedPlaceholders("<a href='{0}'>{0}</a> ({1})", ['/join', 2]),
    ).toBe("<a href='/join'>/join</a> (2)");
  });

  test('keeps the replacement patterns of a value as plain text', () => {
    expect(fillIndexedPlaceholders('Salle {0}', ['$& $1'])).toBe('Salle $& $1');
  });
});
