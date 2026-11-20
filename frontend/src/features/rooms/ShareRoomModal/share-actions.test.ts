import { toDefaultShareActions } from './share-actions';

describe('toDefaultShareActions', () => {
  test('checks the moderation right when the platform configures nothing', () => {
    expect(toDefaultShareActions()).toEqual([
      { id: 'contrib', displayName: 'contrib' },
    ]);
  });

  test('follows the platform configuration, ignoring unknown rights', () => {
    expect(
      toDefaultShareActions(['webconference.manager', 'webconference.read']),
    ).toEqual([{ id: 'manager', displayName: 'manager' }]);
    expect(toDefaultShareActions([])).toEqual([]);
  });
});
