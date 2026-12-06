import { Card, Tooltip } from '@edifice.io/react';
import { IconRecordVideo } from '@edifice.io/react/icons';
import { useTranslation } from 'react-i18next';
import { Room } from '~/models/room';
import { hasActiveSession } from '~/utils/room';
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
          <span className="d-flex p-8 bg-white rounded-3 flex-shrink-0">
            <IconRecordVideo width={20} height={20} />
          </span>
          <div className="flex-fill overflow-hidden">
            <Card.Title className="mb-0">
              {/* Card's own click target cannot be named: the room name is the card's control,
                  stretched over the whole card. */}
              <button
                data-testid="room-card-select"
                type="button"
                aria-current={isSelected ? 'true' : undefined}
                className="stretched-link d-block w-100 p-0 border-0 bg-transparent text-reset text-start text-truncate fw-normal"
                onClick={() => onSelect(room.id)}
              >
                {room.name}
              </button>
            </Card.Title>
            {subtitle && (
              <Card.Text className="caption text-subtext">{subtitle}</Card.Text>
            )}
          </div>
          {indicators.length > 0 && (
            // Raised above the stretched room button so the tooltips receive hover.
            <div
              data-testid="room-card-indicators"
              className="d-flex flex-column gap-8 position-relative z-2"
            >
              {indicators.map(({ label, Icon, className, isDecorative }) => (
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
                    className={className}
                  />
                </Tooltip>
              ))}
            </div>
          )}
        </Card.Body>
      </Card>
    </div>
  );
};
