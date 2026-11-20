import { Card, Tooltip } from '@edifice.io/react';
import {
  IconHourglass,
  IconRecord,
  IconUsers,
  IconVideo,
} from '@edifice.io/react/icons';
import { ComponentType, SVGProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Room } from '~/models/room';
import { hasActiveSession } from '~/utils/room';

type RoomCardProps = {
  room: Room;
  isSelected: boolean;
  structureName?: string;
  onSelect: (roomId: string) => void;
};

type RoomFeature = {
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
};

export const RoomCard = ({
  room,
  isSelected,
  structureName,
  onSelect,
}: RoomCardProps) => {
  const { t } = useTranslation('webconference');

  const features: RoomFeature[] = [];
  if (room.allow_waiting_room) {
    features.push({
      label: t('webconference.room.waiting.room.enabled'),
      Icon: IconHourglass,
    });
  }
  if (room.collab) {
    features.push({ label: t('webconference.room.shared'), Icon: IconUsers });
  }
  if (room.allow_streaming) {
    features.push({
      label: t('webconference.room.tooltip.streaming'),
      Icon: IconRecord,
    });
  }

  return (
    <Card
      isSelectable={false}
      isSelected={isSelected}
      onClick={() => onSelect(room.id)}
      className={`rounded-3 ${isSelected ? 'bg-primary-200 border-primary' : ''}`}
    >
      <Card.Body space="16">
        <div className="position-relative flex-shrink-0">
          <div className="d-flex rounded-3 p-12 bg-light-visioconf color-app-visioconf">
            <IconVideo width={24} height={24} aria-hidden="true" />
          </div>
          {hasActiveSession(room) && (
            <span className="position-absolute top-0 start-100 translate-middle p-4 bg-success border border-white rounded-circle">
              <span className="visually-hidden">
                {t('webconference.session.active')}
              </span>
            </span>
          )}
        </div>
        <div className="flex-fill overflow-hidden">
          <Card.Title className="mb-0">{room.name}</Card.Title>
          {structureName && <Card.Text>{structureName}</Card.Text>}
        </div>
        {features.length > 0 && (
          // Raised above the card's full-size click target so the tooltips receive hover.
          <div className="d-flex gap-8 text-gray-700 position-relative z-2">
            {features.map(({ label, Icon }) => (
              <Tooltip key={label} message={label} placement="top">
                <Icon
                  role="img"
                  aria-hidden={false}
                  aria-label={label}
                  width={20}
                  height={20}
                />
              </Tooltip>
            ))}
          </div>
        )}
      </Card.Body>
    </Card>
  );
};
