import { IconPhoneOutgoing } from '@edifice.io/react/icons';
import { renderHook } from '@testing-library/react';
import { mockRooms } from '~/mocks/rooms';
import { Room } from '~/models/room';
import { useRoomIndicators } from './useRoomIndicators';

const getIndicators = (changes: Partial<Room>) => {
  const { result } = renderHook(() =>
    useRoomIndicators({ ...mockRooms[0], ...changes }),
  );
  return result.current.map(({ label, isDecorative }) => ({
    label,
    isDecorative,
  }));
};

describe('useRoomIndicators', () => {
  test('shows the waiting room and the sharing of a room at rest', () => {
    expect(
      getIndicators({
        active_session: null,
        allow_waiting_room: true,
        collab: true,
      }),
    ).toEqual([
      { label: "Salle d'attente activée", isDecorative: false },
      { label: 'Salle partagée', isDecorative: false },
    ]);
  });

  test('marks the running session with the outgoing call icon, in the success color', () => {
    const { result } = renderHook(() =>
      useRoomIndicators({ ...mockRooms[0], active_session: 'session-1' }),
    );

    expect(result.current[0]).toMatchObject({
      label: 'Séance en cours',
      Icon: IconPhoneOutgoing,
      className: 'text-support-success-700',
    });
  });

  test('shows the running session instead of the waiting room', () => {
    expect(
      getIndicators({
        active_session: 'session-1',
        allow_waiting_room: true,
        collab: true,
      }),
    ).toEqual([
      // The card subtitle already reads the running session out.
      { label: 'Séance en cours', isDecorative: true },
      { label: 'Salle partagée', isDecorative: false },
    ]);
  });

  test('shows nothing for a private room without waiting room at rest', () => {
    expect(
      getIndicators({
        active_session: null,
        allow_waiting_room: false,
        collab: false,
      }),
    ).toEqual([]);
  });
});
