import { CreateRoomPayload, Room } from '~/models/room';

export const ROOM_NAME_MAX_LENGTH = 50;

export type RoomFormValues = {
  structure: string;
  name: string;
  guest_link_enabled: boolean;
  allow_waiting_room: boolean;
  allow_streaming: boolean;
  streaming_link: string;
  streaming_key: string;
};

export const getRoomFormDefaultValues = (
  room: Room | undefined,
  defaultStructureId: string,
): RoomFormValues => ({
  structure: room?.structure ?? defaultStructureId,
  name: room?.name ?? '',
  guest_link_enabled: room?.guest_link_enabled ?? false,
  allow_waiting_room: room?.allow_waiting_room ?? true,
  allow_streaming: room?.allow_streaming ?? false,
  streaming_link: room?.streaming_link ?? '',
  streaming_key: room?.streaming_key ?? '',
});

export const isRoomFormComplete = ({
  name,
  allow_streaming,
  streaming_link,
  streaming_key,
}: RoomFormValues) =>
  name.trim() !== '' &&
  (!allow_streaming ||
    (streaming_link.trim() !== '' && streaming_key.trim() !== ''));

export const toRoomPayload = (values: RoomFormValues): CreateRoomPayload => ({
  name: values.name.trim(),
  structure: values.structure,
  allow_waiting_room: values.allow_waiting_room,
  allow_streaming: values.allow_streaming,
  streaming_link: values.streaming_link.trim() || null,
  streaming_key: values.streaming_key.trim() || null,
  guest_link_enabled: values.guest_link_enabled,
});
