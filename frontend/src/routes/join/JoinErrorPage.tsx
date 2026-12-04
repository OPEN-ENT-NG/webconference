import { Heading } from '@edifice.io/react';
import { IconInfoCircle } from '@edifice.io/react/icons';
import { useTranslation } from 'react-i18next';
import { LoaderFunctionArgs, useLoaderData, useParams } from 'react-router-dom';
import { JoinStatusIcon } from '~/features/join/JoinStatusIcon/JoinStatusIcon';
import { StructureOpenedRooms } from '~/features/join/StructureOpenedRooms/StructureOpenedRooms';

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
    <div
      data-testid="join-error-page"
      className="d-flex flex-column align-items-center gap-32 text-center py-32"
    >
      <div className="d-flex flex-column align-items-center gap-16 w-100">
        <JoinStatusIcon icon={IconInfoCircle} />
        <Heading
          data-testid="join-error-page-title"
          level="h2"
          headingStyle="h3"
        >
          {t(`${messageKey}.message`)}
        </Heading>
        <p
          data-testid="join-error-page-description"
          className="col-12 col-lg-6 mb-0"
        >
          {t(`${messageKey}.description`)}
        </p>
      </div>
      {code === 'tooManySessionsPerStructure' && (
        <StructureOpenedRooms roomId={roomId} />
      )}
    </div>
  );
};
