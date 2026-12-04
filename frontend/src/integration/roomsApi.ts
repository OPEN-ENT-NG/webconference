import { http, HttpResponse } from 'msw';
import { onTestFinished } from 'vitest';
import { mockUserInfo } from '~/mocks/handlers';
import { mockMeetingInfo, mockRights, mockRooms } from '~/mocks/rooms';
import { server } from '~/mocks/server';
import { Right, Room, RoomPayload, RoomRecord } from '~/models/room';
import { baseURL } from '~/services/api/rooms.service';

export type ApiRequest = {
  method: string;
  // Path and query string, as the server receives them.
  path: string;
  body?: unknown;
};

// Logs every request sent to the module API, whichever handler answers it.
export const recordApiRequests = () => {
  const requests: ApiRequest[] = [];
  const onRequest = ({ request }: { request: Request }) => {
    const { pathname, search } = new URL(request.url);
    // The public configuration belongs to the platform, not to the module API.
    if (
      !pathname.startsWith(`${baseURL}/`) ||
      pathname === `${baseURL}/conf/public`
    ) {
      return;
    }
    const entry: ApiRequest = {
      method: request.method,
      path: `${pathname}${search}`,
    };
    requests.push(entry);
    // Cloned right away: the handler reads the same body.
    void request
      .clone()
      .text()
      .then((text) => {
        if (text) entry.body = JSON.parse(text);
      });
  };
  server.events.on('request:start', onRequest);
  onTestFinished(() => {
    server.events.removeListener('request:start', onRequest);
  });
  return requests;
};

const toRecord = ({ owner_id, ...room }: Room): RoomRecord => ({
  ...room,
  owner: owner_id,
});

type RoomsApiOptions = {
  rooms?: Room[];
  rights?: Right[];
};

// A stateful stand-in for the module API: what the application writes, it reads back.
export const mockRoomsApi = ({
  rooms: initialRooms = mockRooms,
  rights = mockRights,
}: RoomsApiOptions = {}) => {
  let rooms = initialRooms.map((room) => ({ ...room }));
  let createdCount = 0;
  let guestLinkCount = 0;

  const findRoom = (id: unknown) => rooms.find((room) => room.id === id);
  const isActive = (id: unknown) => findRoom(id)?.active_session != null;
  const updateRoom = (id: unknown, changes: Partial<Room>) => {
    rooms = rooms.map((room) =>
      room.id === id ? { ...room, ...changes } : room,
    );
    return findRoom(id);
  };
  // Status endpoints answer 204 with an empty body without an active session.
  const noContent = () => new HttpResponse(null, { status: 204 });

  server.use(
    http.get(`${baseURL}/rooms`, () => HttpResponse.json(rooms)),
    http.get(`${baseURL}/rooms/rights/all`, () => HttpResponse.json(rights)),
    http.post(`${baseURL}/rooms/:isPublic`, async ({ request }) => {
      const payload = (await request.json()) as RoomPayload;
      createdCount += 1;
      const id = `created-room-${createdCount}`;
      const room: Room = {
        ...payload,
        id,
        owner_id: mockUserInfo.userId,
        sessions: 0,
        link: `https://ent.example${baseURL}/rooms/${id}/join`,
        collab: false,
        opener: null,
        ...(payload.guest_link_enabled && {
          guest_link: `https://ent.example${baseURL}/pub/${id}`,
          guest_link_state: 'next' as const,
        }),
      };
      rooms = [...rooms, room];
      return HttpResponse.json(toRecord(room));
    }),
    http.put(`${baseURL}/rooms/:id/:isPublic`, async ({ request, params }) => {
      const payload = (await request.json()) as RoomPayload;
      const room = updateRoom(params.id, payload);
      return room
        ? HttpResponse.json(toRecord(room))
        : new HttpResponse(null, { status: 404 });
    }),
    http.delete(`${baseURL}/rooms/:id`, ({ params }) => {
      rooms = rooms.filter((room) => room.id !== params.id);
      return HttpResponse.json({});
    }),
    http.get(`${baseURL}/rooms/:id/running`, ({ params }) =>
      isActive(params.id) ? HttpResponse.json({ running: true }) : noContent(),
    ),
    http.get(`${baseURL}/rooms/:id/meetingInfo`, ({ params }) =>
      isActive(params.id) ? HttpResponse.json(mockMeetingInfo) : noContent(),
    ),
    http.post(`${baseURL}/rooms/:id/end`, ({ params }) => {
      updateRoom(params.id, {
        active_session: null,
        opener: null,
        streaming_active: false,
      });
      return noContent();
    }),
    http.post(`${baseURL}/rooms/:id/stream/:action`, ({ params }) => {
      updateRoom(params.id, { streaming_active: params.action === 'start' });
      return HttpResponse.json({});
    }),
    http.post(`${baseURL}/rooms/:id/guest-link`, ({ params }) => {
      guestLinkCount += 1;
      const room = updateRoom(params.id, {
        guest_link: `https://ent.example${baseURL}/pub/regenerated-${guestLinkCount}`,
        guest_link_state: 'next',
      });
      return room
        ? HttpResponse.json(toRecord(room))
        : new HttpResponse(null, { status: 404 });
    }),
  );

  return {
    requests: recordApiRequests(),
    getRoom: (id: string) => findRoom(id),
    // Changes made on the server by someone else.
    updateRoom: (id: string, changes: Partial<Room>) => {
      updateRoom(id, changes);
    },
  };
};
