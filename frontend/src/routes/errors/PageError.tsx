import { ButtonBeta, Heading } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useRouteError } from 'react-router-dom';
import { AppPageLayout } from '~/components/AppPageLayout/AppPageLayout';

export const PageError = () => {
  const error = useRouteError();
  const navigate = useNavigate();
  const { t } = useTranslation();

  console.error(error);

  // The window opened to join a room has no history: going back would do nothing there.
  const goBack = () =>
    window.history.length > 1 ? navigate(-1) : navigate('/');

  return (
    <AppPageLayout data-testid="page-error">
      <div className="d-flex flex-column gap-16 align-items-center mt-64">
        <Heading
          data-testid="page-error-title"
          level="h1"
          headingStyle="h2"
          className="text-secondary"
        >
          {t('oops')}
        </Heading>
        <ButtonBeta data-testid="page-error-back" onClick={goBack}>
          {t('back')}
        </ButtonBeta>
      </div>
    </AppPageLayout>
  );
};
