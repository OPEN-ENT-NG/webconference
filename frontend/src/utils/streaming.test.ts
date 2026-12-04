import { isAllowedStreamingLink, isValidStreamingKey } from './streaming';

describe('isAllowedStreamingLink', () => {
  test('accepts a PeerTube host over RTMP', () => {
    expect(isAllowedStreamingLink('rtmp://peertube.example.org/live')).toBe(
      true,
    );
    expect(
      isAllowedStreamingLink('rtmps://live.PeerTube.example.org:1936/live'),
    ).toBe(true);
  });

  test.each([
    ['PeerTube in the path', 'rtmp://evil.example/peertube'],
    ['PeerTube as user info', 'rtmp://peertube@evil.example/live'],
    ['PeerTube as password', 'rtmp://user:peertube@evil.example/live'],
    ['PeerTube in the query', 'rtmp://evil.example/x?peertube'],
    ['another protocol', 'https://peertube.example.org/live'],
    ['a local file', 'file:///tmp/peertube'],
    ['another platform', 'rtmp://stream.example.com/live'],
    ['no address at all', 'peertube'],
  ])('refuses %s', (_case, link) => {
    expect(isAllowedStreamingLink(link)).toBe(false);
  });
});

describe('isValidStreamingKey', () => {
  test('accepts letters, digits, dashes and underscores', () => {
    expect(isValidStreamingKey('3f2a-key_1')).toBe(true);
  });

  test.each([['key?redirect=1'], ['../other'], ['key 1'], ['']])(
    'refuses %j',
    (key) => {
      expect(isValidStreamingKey(key)).toBe(false);
    },
  );
});
