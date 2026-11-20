import { LoadingScreen } from '@edifice.io/react';
import { useQueryClient } from '@tanstack/react-query';
import { Suspense, lazy } from 'react';
import { useRefetchRoomsLater } from '~/hooks/useRefetchRoomsLater';
import { Room } from '~/models/room';
import { roomsService } from '~/services/api/rooms.service';
import {
  roomQueryOptions,
  useGetShareConfig,
} from '~/services/queries/rooms.queries';
import { ROOM_SHARE_ACTIONS, toDefaultShareActions } from './share-actions';

const ShareModal = lazy(async () => {
  const { ShareModal } = await import('@edifice.io/react/modals');
  return { default: ShareModal };
});

type ShareRoomModalProps = {
  room: Room;
  onClose: () => void;
};

export const ShareRoomModal = ({ room, onClose }: ShareRoomModalProps) => {
  const queryClient = useQueryClient();
  const refetchRoomsLater = useRefetchRoomsLater();
  const { data: shareConfig } = useGetShareConfig();

  const handleClose = () => {
    queryClient.invalidateQueries({
      queryKey: roomQueryOptions.rights().queryKey,
    });
    // The server updates the room's `collab` flag only after answering the share request.
    refetchRoomsLater();
    onClose();
  };

  return (
    <Suspense fallback={<LoadingScreen position={false} />}>
      <ShareModal
        isOpen
        shareOptions={{
          resourceId: room.id,
          resourceCreatorId: room.owner_id,
          // ShareModal reads these rights only to resend the user's own direct shares, which
          // PUT /share/resource already keeps server side: the creator is all it needs.
          resourceRights: [`creator:${room.owner_id}`],
          filteredActions: ROOM_SHARE_ACTIONS,
          defaultActions: toDefaultShareActions(
            shareConfig?.overrideDefaultActions,
          ),
          shareUrls: roomsService.getShareUrls(room.id),
        }}
        onSuccess={handleClose}
        onCancel={handleClose}
      />
    </Suspense>
  );
};
