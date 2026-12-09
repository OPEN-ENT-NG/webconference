import {
  ButtonBeta,
  ButtonBetaProps,
  Dropdown,
  DropdownApi,
} from '@edifice.io/react';
import {
  IconDelete,
  IconEdit,
  IconOptions,
  IconSend,
  IconShare,
} from '@edifice.io/react/icons';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  RoomModal,
  useRoomModals,
} from '~/features/rooms/RoomsProvider/RoomsProvider';
import { Room } from '~/models/room';
import { hasActiveSession } from '~/utils/room';
import styles from './RoomActionsMenu.module.css';

type RoomAction = {
  modal: RoomModal;
  label: string;
  icon: JSX.Element;
  isDestructive?: boolean;
};

export const RoomActionsMenu = ({ room }: { room: Room }) => {
  const { t } = useTranslation('webconference');
  const { openModal } = useRoomModals();
  const dropdownRef = useRef<DropdownApi>(null);

  // A running session keeps its settings: the room is edited once it ends.
  const editAction: RoomAction[] = hasActiveSession(room)
    ? []
    : [{ modal: 'edit', label: t('webconference.update'), icon: <IconEdit /> }];
  const actions: RoomAction[] = [
    ...editAction,
    { modal: 'share', label: t('webconference.share'), icon: <IconShare /> },
    {
      modal: 'invite',
      label: t('webconference.invitation'),
      icon: <IconSend />,
    },
    {
      modal: 'delete',
      label: t('webconference.delete'),
      icon: <IconDelete />,
      isDestructive: true,
    },
  ];

  // The menu item goes away with the menu: the modal gives the focus back to the menu button.
  const openAction = (modal: RoomModal) =>
    openModal(modal, dropdownRef.current!.triggerRef.current);

  return (
    <Dropdown ref={dropdownRef} placement="bottom-end">
      {(triggerProps: ButtonBetaProps) => (
        <>
          <ButtonBeta
            {...triggerProps}
            data-testid="room-actions-menu-trigger"
            type="button"
            aria-label={t('webconference.room.actions')}
            color="tertiary"
            variant="ghost"
            leftIcon={<IconOptions />}
          />
          <Dropdown.Menu
            data-testid="room-actions-menu-items"
            role="menu"
            id={triggerProps['aria-controls']}
          >
            {actions.map(({ modal, label, icon, isDestructive }) => (
              <Dropdown.Item
                key={modal}
                data-testid={`room-actions-menu-${modal}`}
                icon={icon}
                className={isDestructive ? styles.destructive : undefined}
                onClick={() => openAction(modal)}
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
