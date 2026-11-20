export type GuestLinkState = 'next' | 'current';

export type Room = {
  id: string;
  name: string;
  owner_id: string;
  sessions: number;
  link: string;
  // Omitted by GET /rooms when the BigBlueButton meeting is no longer running.
  active_session?: string | null;
  structure: string | null;
  collab: boolean;
  opener: string | null;
  allow_waiting_room: boolean;
  allow_streaming: boolean;
  streaming_link: string | null;
  streaming_key: string | null;
  guest_link_enabled: boolean;
  // Only sent to the room's managers.
  guest_link?: string;
  guest_link_state?: GuestLinkState;
};

// GET /rooms/:id, POST and PUT return the raw table row: `owner` is not aliased to `owner_id`.
export type RoomRecord = Omit<Room, 'owner_id'> & {
  owner: string;
  uai?: string;
};

export type CreateRoomPayload = Pick<
  Room,
  | 'name'
  | 'structure'
  | 'allow_waiting_room'
  | 'allow_streaming'
  | 'streaming_link'
  | 'streaming_key'
  | 'guest_link_enabled'
>;

// The update query rewrites collab and opener: omitting them resets the room's moderation state.
export type UpdateRoomPayload = CreateRoomPayload &
  Pick<Room, 'collab' | 'opener'>;

// BigBlueButton values are forwarded as the raw XML strings ("true", "3").
export type MeetingInfo = {
  running: string;
  participantCount: string;
  moderatorCount: string;
};

export type Right = {
  resource_id: string;
  action: string;
};

export type Invitation = {
  link: string;
  subject: string;
  body: string;
  invitees: string[];
};

export type ShareConfig = {
  overrideDefaultActions?: string[];
};

// Owner of an open room of the structure: `id` is the owner's user id.
export type OpenedRoom = {
  id: string;
  displayName: string;
  roomName: string;
};
