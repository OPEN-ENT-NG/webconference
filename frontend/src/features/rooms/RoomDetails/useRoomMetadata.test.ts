import { renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { mockUserInfo } from '~/mocks/handlers';
import { wrapper } from '~/mocks/render';
import { mockRooms } from '~/mocks/rooms';
import { server } from '~/mocks/server';
import { Room } from '~/models/room';
import { useRoomMetadata } from './useRoomMetadata';

const renderMetadata = (changes: Partial<Room>) =>
  renderHook(() => useRoomMetadata({ ...mockRooms[0], ...changes }), {
    wrapper,
  });

describe('useRoomMetadata', () => {
  test('leaves the structure out for a user of a single structure', async () => {
    const { result } = renderMetadata({});

    await waitFor(() =>
      expect(result.current).toBe("Salle d'attente activée · 3 séances"),
    );
  });

  test('starts with the structure for a user of several structures', async () => {
    server.use(
      http.get('/auth/oauth2/userinfo', () =>
        HttpResponse.json({
          ...mockUserInfo,
          structures: ['d4c3b2a1', 'e5f6a7b8'],
          structureNames: ['Fake School', 'Other School'],
        }),
      ),
    );
    const { result } = renderMetadata({});

    await waitFor(() =>
      expect(result.current).toBe(
        "Fake School · Salle d'attente activée · 3 séances",
      ),
    );
  });

  test.each([
    [0, '0 séance'],
    [1, '1 séance'],
    [5, '5 séances'],
  ])(
    'counts %i session(s) of a room without waiting room',
    async (sessions, metadata) => {
      const { result } = renderMetadata({
        allow_waiting_room: false,
        sessions,
      });

      await waitFor(() => expect(result.current).toBe(metadata));
    },
  );
});
