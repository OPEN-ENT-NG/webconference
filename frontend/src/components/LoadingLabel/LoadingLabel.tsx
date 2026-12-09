import { VisuallyHidden } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';

// The skeleton blocks are hidden from assistive technologies: the element assembling them takes
// role="status" and aria-busy, and this label, so the loading is announced once.
export const LoadingLabel = () => {
  const { t } = useTranslation('webconference');

  return <VisuallyHidden>{t('webconference.loading')}</VisuallyHidden>;
};
