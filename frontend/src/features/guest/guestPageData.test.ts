import { readGuestPageData } from './guestPageData';

describe('readGuestPageData', () => {
  test('reads the page data the server writes on the root', () => {
    const root = document.createElement('div');
    Object.assign(root.dataset, {
      token: 'tok',
      roomName: 'Conseil de classe',
      expired: 'false',
      waiting: 'true',
      errorInvalidName: 'true',
      errorUnavailable: 'false',
    });

    expect(readGuestPageData(root)).toEqual({
      token: 'tok',
      roomName: 'Conseil de classe',
      isExpired: false,
      isWaiting: true,
      hasInvalidName: true,
      isUnavailable: false,
    });
  });

  test('reads a root without data as an empty page', () => {
    expect(readGuestPageData(document.createElement('div'))).toEqual({
      token: '',
      roomName: '',
      isExpired: false,
      isWaiting: false,
      hasInvalidName: false,
      isUnavailable: false,
    });
  });
});
