import { ButtonBeta, Flex, Heading } from '@edifice.io/react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useRouteError } from 'react-router-dom';
import { AppPageLayout } from '~/components/AppPageLayout/AppPageLayout';
import styles from './PageError.module.css';

export const PageError = () => {
  const error = useRouteError();
  const navigate = useNavigate();
  const { t } = useTranslation();

  useEffect(() => console.error(error), [error]);

  // The window opened to join a room has no history: going back would do nothing there.
  const goBack = () =>
    window.history.length > 1 ? navigate(-1) : navigate('/');

  return (
    <AppPageLayout data-testid="page-error">
      <Flex direction="column" gap="16" align="center" className={styles.page}>
        <Heading
          data-testid="page-error-title"
          level="h1"
          headingStyle="h2"
          className={styles.title}
        >
          {t('oops')}
        </Heading>
        <ButtonBeta data-testid="page-error-back" onClick={goBack}>
          {t('back')}
        </ButtonBeta>
      </Flex>
    </AppPageLayout>
  );
};
