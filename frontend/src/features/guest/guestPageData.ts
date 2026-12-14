export type GuestPageData = {
  token: string;
  roomName: string;
  isExpired: boolean;
  isWaiting: boolean;
  hasInvalidName: boolean;
  isUnavailable: boolean;
};

// GuestController fills these attributes of guest.html, writing its booleans as "true" or "false".
export const readGuestPageData = ({ dataset }: HTMLElement): GuestPageData => ({
  token: dataset.token ?? '',
  roomName: dataset.roomName ?? '',
  isExpired: dataset.expired === 'true',
  isWaiting: dataset.waiting === 'true',
  hasInvalidName: dataset.errorInvalidName === 'true',
  isUnavailable: dataset.errorUnavailable === 'true',
});
