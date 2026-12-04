import {
  MeetingInfo,
  OpenedRoom,
  Right,
  Room,
  RoomRecord,
} from '~/models/room';

export const mockRooms: Room[] = [
  {
    id: 'room-1',
    name: 'Conseil de classe',
    owner_id: 'a1b2c3d4',
    sessions: 3,
    link: 'https://ent.example/webconference/rooms/room-1/join',
    active_session: 'session-1',
    structure: 'd4c3b2a1',
    collab: false,
    opener: 'Fake User',
    allow_waiting_room: true,
    allow_streaming: false,
    streaming_link: null,
    streaming_key: null,
    guest_link_enabled: true,
    guest_link: 'https://ent.example/webconference/pub/token-1',
    guest_link_state: 'current',
  },
  {
    id: 'room-2',
    name: 'Réunion parents-professeurs',
    owner_id: 'e5f6g7h8',
    sessions: 0,
    link: 'https://ent.example/webconference/rooms/room-2/join',
    structure: 'd4c3b2a1',
    collab: false,
    opener: null,
    allow_waiting_room: false,
    allow_streaming: false,
    streaming_link: null,
    streaming_key: null,
    guest_link_enabled: false,
  },
];

const { owner_id, ...roomFields } = mockRooms[0];

export const mockRoomRecord: RoomRecord = {
  ...roomFields,
  owner: owner_id,
  uai: '0123456A',
};

export const mockRights: Right[] = [
  {
    resource_id: 'room-2',
    action:
      'fr-openent-webConference-controller-RoomController|initContribSharingRight',
  },
];

export const mockMeetingInfo: MeetingInfo = {
  running: 'true',
  participantCount: '4',
  moderatorCount: '1',
};

export const mockJoinUrl =
  'https://bbb.example/bigbluebutton/api/join?meetingID=session-1';

export const mockOpenedRooms: OpenedRoom[] = [
  { id: 'e5f6g7h8', displayName: 'Marie Durand', roomName: 'Cours de maths' },
  { id: 'i9j0k1l2', displayName: 'Paul Martin', roomName: 'Conseil de classe' },
];
