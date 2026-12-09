import { Alert, ButtonBeta, ModalBeta } from '@edifice.io/react';
import type { ShareResourcesRef } from '@edifice.io/react/modals';
import { useQueryClient } from '@tanstack/react-query';
import { Suspense, lazy, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useModalSize } from '~/hooks/useModalSize';
import { useRefetchRoomsLater } from '~/hooks/useRefetchRoomsLater';
import { Room } from '~/models/room';
import { roomsService } from '~/services/api/rooms.service';
import {
  roomQueryOptions,
  useGetShareConfig,
} from '~/services/queries/rooms.queries';
import { ROOM_SHARE_ACTIONS, toDefaultShareActions } from './share-actions';
import { ShareResourcesSkeleton } from './ShareResourcesSkeleton';
import styles from './ShareRoomModal.module.css';

const ShareResources = lazy(async () => {
  const { ShareResources } = await import('@edifice.io/react/modals');
  return { default: ShareResources };
});

type ShareRoomModalProps = {
  room: Room;
  onClose: () => void;
};

// The ShareModal of the framework is a legacy Modal, which opens under the PageLayout header:
// its share form is laid out here in a ModalBeta, as in the other modals of the app.
export const ShareRoomModal = ({ room, onClose }: ShareRoomModalProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const refetchRoomsLater = useRefetchRoomsLater();
  const { data: shareConfig } = useGetShareConfig();
  const shareResourcesRef = useRef<ShareResourcesRef>(null);
  const [isSaving, setIsSaving] = useState(false);
  const size = useModalSize('l');

  const handleClose = () => {
    queryClient.invalidateQueries({
      queryKey: roomQueryOptions.rights().queryKey,
    });
    // The server updates the room's `collab` flag only after answering the share request.
    refetchRoomsLater();
    onClose();
  };

  return (
    <ModalBeta
      id="share-room-modal"
      data-testid="share-room-modal"
      size={size}
      isOpen
      onModalClose={handleClose}
    >
      <ModalBeta.Header onModalClose={handleClose}>
        {t('share.title')}
      </ModalBeta.Header>
      <ModalBeta.Body>
        <Alert type="info" className={styles.notice}>
          {t('explorer.modal.share.alert.community')}
        </Alert>
        <Suspense fallback={<ShareResourcesSkeleton />}>
          <ShareResources
            ref={shareResourcesRef}
            shareOptions={{
              resourceId: room.id,
              resourceCreatorId: room.owner_id,
              // ShareResources reads these rights only to resend the user's own direct shares,
              // which PUT /share/resource already keeps server side: the creator is all it needs.
              resourceRights: [`creator:${room.owner_id}`],
              filteredActions: ROOM_SHARE_ACTIONS,
              defaultActions: toDefaultShareActions(
                shareConfig?.overrideDefaultActions,
              ),
              shareUrls: roomsService.getShareUrls(room.id),
            }}
            onSuccess={handleClose}
            onSubmit={setIsSaving}
            classNameSearchInput={styles.search}
          />
        </Suspense>
      </ModalBeta.Body>
      <ModalBeta.Footer>
        <ButtonBeta
          data-testid="share-room-modal-cancel"
          variant="ghost"
          color="tertiary"
          onClick={handleClose}
          disabled={isSaving}
        >
          {t('explorer.cancel')}
        </ButtonBeta>
        <ButtonBeta
          data-testid="share-room-modal-submit"
          isLoading={isSaving}
          disabled={isSaving}
          onClick={() => shareResourcesRef.current?.handleShare()}
        >
          {t('share')}
        </ButtonBeta>
      </ModalBeta.Footer>
    </ModalBeta>
  );
};
