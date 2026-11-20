import { Dropdown, IconButton, IconButtonProps } from '@edifice.io/react';
import {
  IconDelete,
  IconEdit,
  IconMail,
  IconOptions,
  IconShare,
} from '@edifice.io/react/icons';
import { RefAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import {
  RoomModal,
  useRoomModals,
} from '~/features/rooms/RoomsProvider/RoomsProvider';
import { Room } from '~/models/room';
import { hasActiveSession } from '~/utils/room';

type TriggerProps = Omit<IconButtonProps, 'ref'> &
  RefAttributes<HTMLButtonElement>;

export const RoomActionsMenu = ({ room }: { room: Room }) => {
  const { t } = useTranslation('webconference');
  const { openModal } = useRoomModals();

  const actions: Array<{
    modal: RoomModal;
    label: string;
    icon: JSX.Element;
    disabled?: boolean;
  }> = [
    {
      modal: 'edit',
      label: t('webconference.update'),
      icon: <IconEdit />,
      disabled: hasActiveSession(room),
    },
    { modal: 'share', label: t('webconference.share'), icon: <IconShare /> },
    {
      modal: 'invite',
      label: t('webconference.invitation.messaging'),
      icon: <IconMail />,
    },
    { modal: 'delete', label: t('webconference.delete'), icon: <IconDelete /> },
  ];

  return (
    <Dropdown placement="bottom-end">
      {(triggerProps: TriggerProps) => (
        <>
          <IconButton
            {...triggerProps}
            type="button"
            aria-label={t('webconference.room.actions')}
            color="tertiary"
            variant="ghost"
            icon={<IconOptions />}
          />
          <Dropdown.Menu>
            {actions.map(({ modal, label, icon, disabled }) => (
              <Dropdown.Item
                key={modal}
                icon={icon}
                disabled={disabled}
                aria-disabled={disabled || undefined}
                // The menu also runs onClick from the keyboard, ignoring `disabled`.
                onClick={disabled ? undefined : () => openModal(modal)}
              >
                {label}
              </Dropdown.Item>
            ))}
          </Dropdown.Menu>
        </>
      )}
    </Dropdown>
  );
};
