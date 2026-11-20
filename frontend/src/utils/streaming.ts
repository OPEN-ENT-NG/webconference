// Each entry is matched as a regular expression against the RTMP URL.
export const ALLOWED_STREAMING_PLATFORMS = ['peertube'];

export const isAllowedStreamingLink = (link: string) =>
  ALLOWED_STREAMING_PLATFORMS.some((platform) =>
    new RegExp(platform).test(link),
  );
