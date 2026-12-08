import {
  IconClock,
  IconPhoneOutgoing,
  IconShare,
} from '@edifice.io/react/icons';
import { ComponentType, SVGProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Room } from '~/models/room';
import { hasActiveSession } from '~/utils/room';

export type RoomIndicator = {
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  className: string;
  // The card subtitle already reads the running session out.
  isDecorative: boolean;
};

// The card keeps two indicator slots: the session state (running, else waiting room) and the sharing.
export const useRoomIndicators = (room: Room): RoomIndicator[] => {
  const { t } = useTranslation('webconference');

  const indicators: RoomIndicator[] = [];
  if (hasActiveSession(room)) {
    indicators.push({
      label: t('webconference.session.active'),
      Icon: IconPhoneOutgoing,
      className: 'text-support-success-700',
      isDecorative: true,
    });
  } else if (room.allow_waiting_room) {
    indicators.push({
      label: t('webconference.room.waiting.room.enabled'),
      Icon: IconClock,
      className: 'text-gray-800',
      isDecorative: false,
    });
  }
  if (room.collab) {
    indicators.push({
      label: t('webconference.room.shared'),
      Icon: IconShare,
      className: 'text-gray-800',
      isDecorative: false,
    });
  }
  return indicators;
};
