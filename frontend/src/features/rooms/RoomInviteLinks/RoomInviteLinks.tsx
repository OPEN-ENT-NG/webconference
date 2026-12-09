import { ButtonBeta, Flex } from '@edifice.io/react';
import { IconRefresh } from '@edifice.io/react/icons';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CopyLinkField } from '~/components/CopyLinkField/CopyLinkField';
import { RegenerateGuestLinkModal } from '~/features/rooms/RegenerateGuestLinkModal/RegenerateGuestLinkModal';
import { useWorkflowRights } from '~/hooks/useWorkflowRights';
import { Room } from '~/models/room';
import { useGetAllowsPublic } from '~/services/queries/rooms.queries';
import { getRoomJoinUrl } from '~/utils/room';
import styles from './RoomInviteLinks.module.css';

export const RoomInviteLinks = ({ room }: { room: Room }) => {
  const { t } = useTranslation('webconference');
  const { data: allowPublicLink } = useGetAllowsPublic();
  const { canCreateGuestLink } = useWorkflowRights();
  const [isRegenerateOpen, setIsRegenerateOpen] = useState(false);
  const regenerateButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <Flex data-testid="room-invite-links" direction="column" gap="24">
      <CopyLinkField
        id="room-ent-link"
        label={t('webconference.room.link.ent')}
        link={getRoomJoinUrl(room.id)}
      />
      {allowPublicLink && room.guest_link && (
        <Flex data-testid="room-invite-links-guest" direction="column" gap="2">
          <CopyLinkField
            id="room-guest-link"
            label={t('webconference.guest.link')}
            link={room.guest_link}
            notice={
              room.guest_link_state === 'current'
                ? t('webconference.guest.link.current')
                : t('webconference.guest.link.next')
            }
          />
          {/* Regenerating gives out a new public link: it takes the guest link right, showing it does not. */}
          {canCreateGuestLink && (
            <>
              <ButtonBeta
                ref={regenerateButtonRef}
                data-testid="room-invite-links-regenerate"
                variant="ghost"
                color="tertiary"
                leftIcon={<IconRefresh />}
                className={styles.regenerate}
                onClick={() => setIsRegenerateOpen(true)}
              >
                {t('webconference.guest.link.regenerate')}
              </ButtonBeta>
              <RegenerateGuestLinkModal
                roomId={room.id}
                isOpen={isRegenerateOpen}
                returnFocusRef={regenerateButtonRef}
                onClose={() => setIsRegenerateOpen(false)}
              />
            </>
          )}
        </Flex>
      )}
    </Flex>
  );
};
