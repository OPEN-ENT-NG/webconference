import { Flex, Heading } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { GuestJoinForm } from '~/features/guest/GuestJoinForm/GuestJoinForm';
import { GuestPageData } from '~/features/guest/guestPageData';
import styles from './GuestPage.module.css';

export const GuestPage = ({ isExpired, ...data }: GuestPageData) => {
  const { t } = useTranslation('webconference');

  return (
    <main className={styles.screen}>
      <div data-testid="guest-card" className={styles.card}>
        {isExpired ? (
          <Flex direction="column" gap="8">
            <Heading level="h1" headingStyle="h4" className={styles.title}>
              {t('webconference.guest.expired.title')}
            </Heading>
            <p className={styles.message}>
              {t('webconference.guest.expired.description')}
            </p>
          </Flex>
        ) : (
          <GuestJoinForm {...data} />
        )}
      </div>
    </main>
  );
};
