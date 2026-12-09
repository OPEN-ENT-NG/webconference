import { Flex, Heading } from '@edifice.io/react';
import { IconInfoCircle } from '@edifice.io/react/icons';
import { useTranslation } from 'react-i18next';
import { LoaderFunctionArgs, useLoaderData, useParams } from 'react-router-dom';
import { StatusScreen } from '~/components/StatusScreen/StatusScreen';
import { JoinStatusIcon } from '~/features/join/JoinStatusIcon/JoinStatusIcon';
import { StructureOpenedRooms } from '~/features/join/StructureOpenedRooms/StructureOpenedRooms';
import styles from './JoinErrorPage.module.css';

// Codes sent by the join route, mapped to the texts of the former server pages.
const MESSAGE_KEYS = {
  tooManyUsers: 'webconference.tooManyUsers',
  tooManySessions: 'webconference.tooManyRooms',
  tooManySessionsPerStructure: 'webconference.tooManyRoomsPerStructure',
} as const;

type JoinErrorCode = keyof typeof MESSAGE_KEYS;

const isJoinErrorCode = (code: string | undefined): code is JoinErrorCode =>
  Object.keys(MESSAGE_KEYS).includes(code ?? '');

export const joinErrorLoader = ({ params }: LoaderFunctionArgs) => {
  if (!isJoinErrorCode(params.code)) {
    throw new Response('Not Found', { status: 404 });
  }
  return params.code;
};

export const JoinErrorPage = () => {
  const { t } = useTranslation('webconference');
  const roomId = useParams<'id'>().id!;
  // joinErrorLoader only lets the known codes through.
  const code = useLoaderData() as JoinErrorCode;

  const messageKey = MESSAGE_KEYS[code];

  return (
    <Flex
      data-testid="join-error-page"
      direction="column"
      align="center"
      gap="32"
      className={styles.page}
    >
      <Flex
        direction="column"
        align="center"
        gap="16"
        className={styles.summary}
      >
        <JoinStatusIcon icon={IconInfoCircle} />
        <Heading
          data-testid="join-error-page-title"
          level="h2"
          headingStyle="h3"
        >
          {t(`${messageKey}.message`)}
        </Heading>
        <StatusScreen.Text data-testid="join-error-page-description">
          {t(`${messageKey}.description`)}
        </StatusScreen.Text>
      </Flex>
      {code === 'tooManySessionsPerStructure' && (
        <StructureOpenedRooms roomId={roomId} />
      )}
    </Flex>
  );
};
