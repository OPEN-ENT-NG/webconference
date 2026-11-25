import illuError from '@images/emptyscreen/illu-error.svg';
import { EmptyScreen } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { LoaderFunctionArgs, useLoaderData, useParams } from 'react-router-dom';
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
    <div className="d-flex flex-column gap-24 align-items-center text-center mx-auto my-48 px-16">
      <EmptyScreen
        imageSrc={illuError}
        size={200}
        title={t(`${messageKey}.message`)}
        text={t(`${messageKey}.description`)}
      />
      {code === 'tooManySessionsPerStructure' && (
        <StructureOpenedRooms roomId={roomId} />
      )}
    </div>
  );
};
