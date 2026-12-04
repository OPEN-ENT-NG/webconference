import { renderHook } from '@testing-library/react';
import {
  useDeletedRoom,
  useRoomModals,
  useRoomSelection,
} from './RoomsProvider';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('RoomsProvider', () => {
  test.each([
    ['useRoomModals', useRoomModals],
    ['useRoomSelection', useRoomSelection],
    ['useDeletedRoom', useDeletedRoom],
  ])('refuses %s outside of a RoomsProvider', (_name, useRoomsHook) => {
    // React reports the error thrown while rendering.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => renderHook(() => useRoomsHook())).toThrow(
      'Rooms hooks must be used within a RoomsProvider',
    );
  });
});
