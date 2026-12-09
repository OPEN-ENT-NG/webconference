import { Card, Flex, Tooltip } from '@edifice.io/react';
import { IconRecordVideo } from '@edifice.io/react/icons';
import { useTranslation } from 'react-i18next';
import { Room } from '~/models/room';
import { hasActiveSession } from '~/utils/room';
import styles from './RoomCard.module.css';
import { useRoomIndicators } from './useRoomIndicators';

type RoomCardProps = {
  room: Room;
  isSelected: boolean;
  structureName?: string;
  onSelect: (roomId: string) => void;
};

export const RoomCard = ({
  room,
  isSelected,
  structureName,
  onSelect,
}: RoomCardProps) => {
  const { t } = useTranslation('webconference');
  const indicators = useRoomIndicators(room);
  const subtitle = hasActiveSession(room)
    ? t('webconference.session.active')
    : structureName;

  return (
    <div data-testid="room-card">
      <Card isSelectable={false} isClickable={false} isSelected={isSelected}>
        <Card.Body space="8">
          <Flex as="span" className={styles.icon}>
            <IconRecordVideo width={20} height={20} />
          </Flex>
          <div className={styles.content}>
            <Card.Title className={styles.title}>
              {/* Card's own click target cannot be named: the room name is the card's control. */}
              <button
                data-testid="room-card-select"
                type="button"
                aria-current={isSelected ? 'true' : undefined}
                className={styles.select}
                onClick={() => onSelect(room.id)}
              >
                {room.name}
              </button>
            </Card.Title>
            {subtitle && (
              <Card.Text className={styles.subtitle}>{subtitle}</Card.Text>
            )}
          </div>
          {indicators.length > 0 && (
            <Flex
              data-testid="room-card-indicators"
              direction="column"
              gap="8"
              className={styles.indicators}
            >
              {indicators.map(({ label, Icon, tone, isDecorative }) => (
                <Tooltip
                  key={label}
                  data-testid="room-card-indicator"
                  message={label}
                  placement="top"
                >
                  <Icon
                    role={isDecorative ? undefined : 'img'}
                    aria-hidden={isDecorative}
                    aria-label={isDecorative ? undefined : label}
                    width={16}
                    height={16}
                    className={styles[tone]}
                  />
                </Tooltip>
              ))}
            </Flex>
          )}
        </Card.Body>
      </Card>
    </div>
  );
};
