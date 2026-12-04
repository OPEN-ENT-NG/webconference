import { http, HttpResponse } from 'msw';
import {
  mockJoinUrl,
  mockMeetingInfo,
  mockOpenedRooms,
  mockRights,
  mockRoomRecord,
  mockRooms,
} from '~/mocks/rooms';
import { server } from '~/mocks/server';
import { RoomPayload, Invitation } from '~/models/room';
import { baseURL, roomsService } from './rooms.service';

const requests: Request[] = [];
const recordRequest = ({ request }: { request: Request }) => {
  requests.push(request.clone());
};

const lastRequest = () => {
  const request = requests[requests.length - 1];
  return {
    method: request.method,
    path: new URL(request.url).pathname,
    json: () => request.json(),
  };
};

const roomPayload: RoomPayload = {
  name: 'Conseil de classe',
  structure: 'd4c3b2a1',
  allow_waiting_room: true,
  allow_streaming: false,
  streaming_link: null,
  streaming_key: null,
  guest_link_enabled: true,
};

beforeEach(() => {
  requests.length = 0;
  server.events.on('request:start', recordRequest);
});

afterEach(() => {
  server.events.removeListener('request:start', recordRequest);
});

describe('roomsService queries', () => {
  test('lists the rooms', async () => {
    await expect(roomsService.getRooms()).resolves.toStrictEqual(mockRooms);
    expect(lastRequest()).toMatchObject({
      method: 'GET',
      path: '/webconference/rooms',
    });
  });

  test('gets one room', async () => {
    await expect(roomsService.getRoom('room-1')).resolves.toStrictEqual(
      mockRoomRecord,
    );
    expect(lastRequest().path).toBe('/webconference/rooms/room-1');
  });

  test('gets the rights of the user on all rooms', async () => {
    await expect(roomsService.getRights()).resolves.toStrictEqual(mockRights);
    expect(lastRequest().path).toBe('/webconference/rooms/rights/all');
  });

  test('reads whether public links are allowed', async () => {
    await expect(roomsService.getAllowsPublic()).resolves.toBe(true);
    expect(lastRequest().path).toBe('/webconference/allowsPublic');
  });

  test.each([
    ['true', true],
    ['false', false],
    [false, false],
  ])('reads the public link flag %j as %s', async (flag, expected) => {
    server.use(
      http.get(`${baseURL}/allowsPublic`, () =>
        HttpResponse.json({ allow_public_link: flag }),
      ),
    );

    await expect(roomsService.getAllowsPublic()).resolves.toBe(expected);
  });

  test('gets the share configuration', async () => {
    await expect(roomsService.getShareConfig()).resolves.toStrictEqual({
      overrideDefaultActions: ['webconference.contrib'],
    });
    expect(lastRequest().path).toBe('/webconference/config/share');
  });
});

describe('roomsService meeting status', () => {
  test('reads the running state of the meeting', async () => {
    await expect(roomsService.isRunning('room-1')).resolves.toBe(true);
    expect(lastRequest().path).toBe('/webconference/rooms/room-1/running');
  });

  test('considers a room without active session as not running', async () => {
    server.use(
      http.get(
        `${baseURL}/rooms/:id/running`,
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    await expect(roomsService.isRunning('room-2')).resolves.toBe(false);
  });

  test('gets the meeting info', async () => {
    await expect(roomsService.getMeetingInfo('room-1')).resolves.toStrictEqual(
      mockMeetingInfo,
    );
    expect(lastRequest().path).toBe('/webconference/rooms/room-1/meetingInfo');
  });

  test('returns no meeting info for a room without active session', async () => {
    server.use(
      http.get(
        `${baseURL}/rooms/:id/meetingInfo`,
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    await expect(roomsService.getMeetingInfo('room-2')).resolves.toBeNull();
  });

  test('reads whether a waiting user can join the room', async () => {
    await expect(roomsService.isJoinable('room-1')).resolves.toBe(false);
    expect(lastRequest().path).toBe('/webconference/rooms/room-1/join/status');
  });

  test('lists the open rooms of the structure of a room', async () => {
    await expect(
      roomsService.getStructureOpenedRooms('room-1'),
    ).resolves.toStrictEqual(mockOpenedRooms);
    expect(lastRequest().path).toBe(
      '/webconference/rooms/room-1/structure/opened-rooms',
    );
  });
});

describe('roomsService mutations', () => {
  test('creates a room with the guest link flag in the path', async () => {
    const created = await roomsService.createRoom(roomPayload);

    expect(created.name).toBe(roomPayload.name);
    const request = lastRequest();
    expect(request.method).toBe('POST');
    expect(request.path).toBe('/webconference/rooms/true');
    await expect(request.json()).resolves.toStrictEqual(roomPayload);
  });

  test('updates a room with the guest link flag in the path', async () => {
    const room = {
      ...roomPayload,
      guest_link_enabled: false,
      collab: true,
      opener: 'Fake User',
    };
    await roomsService.updateRoom('room-1', room);

    const request = lastRequest();
    expect(request.method).toBe('PUT');
    expect(request.path).toBe('/webconference/rooms/room-1/false');
    await expect(request.json()).resolves.toStrictEqual(room);
  });

  test('deletes a room', async () => {
    await roomsService.deleteRoom('room-1');
    expect(lastRequest()).toMatchObject({
      method: 'DELETE',
      path: '/webconference/rooms/room-1',
    });
  });

  // The platform only checks the XSRF token of the requests that are not GET.
  test('ends the meeting of a room with a POST', async () => {
    await roomsService.endRoom('room-1');
    expect(lastRequest()).toMatchObject({
      method: 'POST',
      path: '/webconference/rooms/room-1/end',
    });
  });

  test('starts and stops the stream of a room with a POST', async () => {
    await roomsService.startStream('room-1');
    expect(lastRequest()).toMatchObject({
      method: 'POST',
      path: '/webconference/rooms/room-1/stream/start',
    });

    await roomsService.stopStream('room-1');
    expect(lastRequest()).toMatchObject({
      method: 'POST',
      path: '/webconference/rooms/room-1/stream/stop',
    });
  });

  test('sends an invitation', async () => {
    const invitation: Invitation = {
      link: 'https://ent.example/webconference/rooms/room-1/join',
      subject: 'Invitation',
      body: '<div>Bonjour</div>',
      invitees: ['user-1', 'group-1'],
    };
    await roomsService.sendInvitation('room-1', invitation);

    const request = lastRequest();
    expect(request.method).toBe('POST');
    expect(request.path).toBe('/webconference/rooms/room-1/invitation');
    await expect(request.json()).resolves.toStrictEqual(invitation);
  });

  test('regenerates the guest link', async () => {
    const room = await roomsService.regenerateGuestLink('room-1');

    expect(room.guest_link_state).toBe('next');
    const request = lastRequest();
    expect(request.method).toBe('POST');
    expect(request.path).toBe('/webconference/rooms/room-1/guest-link');
    await expect(request.json()).resolves.toStrictEqual({});
  });
});

describe('roomsService join', () => {
  test('opens a blank window that cannot reach back to the room list', () => {
    const joinWindow = { opener: window } as unknown as Window;
    const open = vi.spyOn(window, 'open').mockReturnValue(joinWindow);

    expect(roomsService.openJoinWindow()).toBe(joinWindow);

    expect(open).toHaveBeenCalledWith('', '_blank');
    expect(joinWindow.opener).toBeNull();
    open.mockRestore();
  });

  test('builds the address of the page that joins a room', () => {
    expect(roomsService.getJoinUrl('room-1')).toBe(
      '/webconference/join/room-1',
    );
  });

  test('joins a room with a POST and gets the address to open', async () => {
    await expect(roomsService.join('room-1')).resolves.toStrictEqual({
      url: mockJoinUrl,
    });
    expect(lastRequest()).toMatchObject({
      method: 'POST',
      path: '/webconference/rooms/room-1/join',
    });
  });

  test('opens the join target in place of the current page', () => {
    const replace = vi.fn();
    // jsdom's location cannot be spied on: its methods are not configurable.
    vi.stubGlobal('location', { replace });

    try {
      roomsService.openJoinTarget({ url: mockJoinUrl });
    } finally {
      vi.unstubAllGlobals();
    }

    expect(replace).toHaveBeenCalledWith(mockJoinUrl);
  });

  test('joins again by replacing the current page with the join route', () => {
    const replace = vi.fn();
    // jsdom's location cannot be spied on: its methods are not configurable.
    vi.stubGlobal('location', { replace });

    try {
      roomsService.retryJoin('room-1');
    } finally {
      vi.unstubAllGlobals();
    }

    expect(replace).toHaveBeenCalledWith('/webconference/join/room-1');
  });
});

describe('roomsService invitees', () => {
  test('searches the users and groups the room can be shared with, without the bookmarks', async () => {
    server.use(
      http.get('/directory/sharebookmark/all', () =>
        HttpResponse.json([{ id: 'bookmark-2', name: 'Enseignants de 6e' }]),
      ),
    );

    const invitees = await roomsService.searchInvitees('room-1', 'ens');

    expect(invitees.map(({ id, type }) => ({ id, type }))).toEqual([
      { id: 'group-1', type: 'group' },
    ]);
    expect(
      requests.some((request) =>
        request.url.endsWith('/webconference/share/json/room-1?search=ens'),
      ),
    ).toBe(true);
  });
});
