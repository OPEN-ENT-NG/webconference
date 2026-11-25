import { Button, Heading, Layout } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useRouteError } from 'react-router-dom';

export const PageError = () => {
  const error = useRouteError();
  const navigate = useNavigate();
  const { t } = useTranslation();

  console.error(error);

  // The window opened to join a room has no history: going back would do nothing there.
  const goBack = () =>
    window.history.length > 1 ? navigate(-1) : navigate('/');

  return (
    <Layout>
      <div className="d-flex flex-column gap-16 align-items-center mt-64">
        <Heading level="h2" headingStyle="h2" className="text-secondary">
          {t('oops')}
        </Heading>
        <Button color="primary" onClick={goBack}>
          {t('back')}
        </Button>
      </div>
    </Layout>
  );
};
