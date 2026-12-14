import {
  Alert,
  ButtonBeta,
  Flex,
  FormControl,
  FormText,
  Heading,
  Input,
  Label,
} from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { GuestPageData } from '~/features/guest/guestPageData';
import styles from './GuestJoinForm.module.css';
import { useGuestJoin } from './useGuestJoin';

const NAME_ERROR_ID = 'guest-name-error';

type GuestJoinFormProps = Omit<GuestPageData, 'isExpired'>;

export const GuestJoinForm = ({
  token,
  roomName,
  isWaiting: initiallyWaiting,
  hasInvalidName,
  isUnavailable,
}: GuestJoinFormProps) => {
  const { t } = useTranslation('webconference');
  const { formRef, isWaiting, isJoining, join } = useGuestJoin(
    token,
    initiallyWaiting,
  );

  return (
    <>
      <Flex direction="column" gap="8">
        <Heading level="h1" headingStyle="h4" className={styles.title}>
          {t('webconference.guest.title')}
        </Heading>
        <p data-testid="guest-room-name" className={styles.room}>
          {roomName}
        </p>
      </Flex>
      {isUnavailable && (
        <Alert type="danger">
          {t('webconference.guest.error.unavailable')}
        </Alert>
      )}
      <form
        ref={formRef}
        data-testid="guest-form"
        method="post"
        action={`/webconference/pub/${token}/join`}
        className={styles.form}
        onSubmit={join}
      >
        <FormControl
          id="guest-name"
          isRequired
          status={hasInvalidName ? 'invalid' : undefined}
        >
          {/* The only field of the form: the mockup marks it as required no more than the server. */}
          <Label requiredText="" className={styles.label}>
            {t('webconference.guest.name.label')}
          </Label>
          <Input
            name="name"
            type="text"
            size="lg"
            maxLength={64}
            autoComplete="name"
            aria-invalid={hasInvalidName || undefined}
            aria-describedby={hasInvalidName ? NAME_ERROR_ID : undefined}
          />
          {/* FormText takes no id: the wrapper carries the one the field's description points to. */}
          {hasInvalidName && (
            <div id={NAME_ERROR_ID}>
              <FormText>{t('webconference.guest.error.invalid-name')}</FormText>
            </div>
          )}
        </FormControl>
        <ButtonBeta type="submit" disabled={isJoining} className={styles.join}>
          {t('webconference.guest.join')}
        </ButtonBeta>
      </form>
      {isWaiting && (
        <Alert type="info">{t('webconference.guest.waiting')}</Alert>
      )}
      <Flex direction="column" gap="8">
        <p className={styles.note}>{t('webconference.guest.admission')}</p>
        <p className={styles.note}>{t('webconference.guest.privacy')}</p>
      </Flex>
    </>
  );
};
