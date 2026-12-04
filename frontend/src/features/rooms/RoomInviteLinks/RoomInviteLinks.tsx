import { ButtonBeta } from '@edifice.io/react';
import { IconRefresh } from '@edifice.io/react/icons';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CopyLinkField } from '~/components/CopyLinkField/CopyLinkField';
import { RegenerateGuestLinkModal } from '~/features/rooms/RegenerateGuestLinkModal/RegenerateGuestLinkModal';
import { Room } from '~/models/room';
import { useGetAllowsPublic } from '~/services/queries/rooms.queries';
import { getRoomJoinUrl } from '~/utils/room';

export const RoomInviteLinks = ({ room }: { room: Room }) => {
  const { t } = useTranslation('webconference');
  const { data: allowPublicLink } = useGetAllowsPublic();
  const [isRegenerateOpen, setIsRegenerateOpen] = useState(false);
  const regenerateButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <div data-testid="room-invite-links" className="d-flex flex-column gap-24">
      <CopyLinkField
        id="room-ent-link"
        label={t('webconference.room.link.ent')}
        link={getRoomJoinUrl(room.id)}
      />
      {allowPublicLink && room.guest_link && (
        <div
          data-testid="room-invite-links-guest"
          className="d-flex flex-column gap-4"
        >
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
          <ButtonBeta
            ref={regenerateButtonRef}
            data-testid="room-invite-links-regenerate"
            variant="ghost"
            color="tertiary"
            leftIcon={<IconRefresh />}
            className="align-self-start"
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
        </div>
      )}
    </div>
  );
};
