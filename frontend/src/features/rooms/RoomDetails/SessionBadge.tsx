import { Badge } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';

export const SessionBadge = ({ isActive }: { isActive: boolean }) => {
  const { t } = useTranslation('webconference');

  return isActive ? (
    <Badge
      data-testid="session-badge"
      variant={{ type: 'status', level: 'success' }}
    >
      {t('webconference.session.active')}
    </Badge>
  ) : (
    <Badge data-testid="session-badge" variant={{ type: 'chip' }}>
      {t('webconference.session.none')}
    </Badge>
  );
};
