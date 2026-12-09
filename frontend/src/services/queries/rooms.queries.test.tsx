import { focusManager } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { wrapper } from '~/mocks/render';
import { mockRooms } from '~/mocks/rooms';
import { server } from '~/mocks/server';
import { useSortedRooms } from '~/hooks/useSortedRooms';
import { baseURL } from '~/services/api/rooms.service';
import { sortRoomsByName } from '~/utils/room';
import { useCreateRoom } from './rooms.queries';

describe('rooms queries', () => {
  test('useSortedRooms returns the rooms sorted by name', async () => {
    const { result } = renderHook(() => useSortedRooms(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toStrictEqual(sortRoomsByName(mockRooms));
  });

  test('useSortedRooms refetches the list when the user comes back to the page', async () => {
    let listCalls = 0;
    server.use(
      http.get(`${baseURL}/rooms`, () => {
        listCalls += 1;
        return HttpResponse.json(mockRooms);
      }),
    );
    const { result } = renderHook(() => useSortedRooms(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    onTestFinished(() => focusManager.setFocused(undefined));
    act(() => focusManager.setFocused(true));

    await waitFor(() => expect(listCalls).toBe(2));
  });

  test('useCreateRoom refetches the rooms list', async () => {
    let listCalls = 0;
    server.use(
      http.get(`${baseURL}/rooms`, () => {
        listCalls += 1;
        return HttpResponse.json(mockRooms);
      }),
    );

    const { result } = renderHook(
      () => ({ rooms: useSortedRooms(), createRoom: useCreateRoom() }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.rooms.isSuccess).toBe(true));
    expect(listCalls).toBe(1);

    await result.current.createRoom.mutateAsync({
      name: 'Nouvelle salle',
      structure: 'd4c3b2a1',
      allow_waiting_room: false,
      allow_streaming: false,
      streaming_link: null,
      streaming_key: null,
      guest_link_enabled: false,
    });

    await waitFor(() => expect(listCalls).toBe(2));
  });
});
