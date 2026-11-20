import { focusManager } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { wrapper } from '~/mocks/render';
import { mockRooms } from '~/mocks/rooms';
import { server } from '~/mocks/server';
import { baseURL } from '~/services/api/rooms.service';
import {
  useCreateRoom,
  useGetMeetingRunning,
  useGetRooms,
} from './rooms.queries';

describe('rooms queries', () => {
  test('useGetRooms returns the rooms list', async () => {
    const { result } = renderHook(() => useGetRooms(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toStrictEqual(mockRooms);
  });

  test('useGetRooms refetches the list when the user comes back to the page', async () => {
    let listCalls = 0;
    server.use(
      http.get(`${baseURL}/rooms`, () => {
        listCalls += 1;
        return HttpResponse.json(mockRooms);
      }),
    );
    const { result } = renderHook(() => useGetRooms(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    act(() => focusManager.setFocused(true));

    await waitFor(() => expect(listCalls).toBe(2));
    focusManager.setFocused(undefined);
  });

  test('useGetMeetingRunning returns the running state', async () => {
    const { result } = renderHook(() => useGetMeetingRunning('room-1'), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBe(true);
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
      () => ({ rooms: useGetRooms(), createRoom: useCreateRoom() }),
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
