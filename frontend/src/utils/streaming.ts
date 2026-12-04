// Same rules as the backend (helper/RoomSettingsValidator.java): BigBlueButton pushes the meeting to
// this RTMP address, so it must name a PeerTube host in the host itself, not in the path or the user info.
const STREAMING_PROTOCOLS = ['rtmp:', 'rtmps:'];
const STREAMING_HOST = /peertube/i;
// The key is appended to the link after a slash: no character may turn it into another path or a query.
const STREAMING_KEY = /^[A-Za-z0-9_-]{1,128}$/;

const parseUrl = (link: string) => {
  try {
    return new URL(link);
  } catch {
    return null;
  }
};

export const isAllowedStreamingLink = (link: string) => {
  const url = parseUrl(link);
  return (
    url !== null &&
    STREAMING_PROTOCOLS.includes(url.protocol) &&
    url.username === '' &&
    url.password === '' &&
    STREAMING_HOST.test(url.hostname)
  );
};

export const isValidStreamingKey = (key: string) => STREAMING_KEY.test(key);
