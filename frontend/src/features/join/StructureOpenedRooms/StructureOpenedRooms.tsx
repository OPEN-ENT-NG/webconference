import {
  Alert,
  Heading,
  LoadingScreen,
  Table,
  VisuallyHidden,
} from '@edifice.io/react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { useWorkflowRights } from '~/hooks/useWorkflowRights';
import { useGetStructureOpenedRooms } from '~/services/queries/rooms.queries';
import { fillIndexedPlaceholders } from '~/utils/placeholders';

// The conversation app still routes the AngularJS compose URL to its new editor.
const getWriteMessageUrl = (userId: string) =>
  `/conversation/conversation#/write-mail/${userId}/User`;

export const StructureOpenedRooms = ({ roomId }: { roomId: string }) => {
  const { t } = useTranslation('webconference');
  const headingId = useId();
  const { canWriteMessage } = useWorkflowRights();
  const {
    data: openedRooms,
    isPending,
    isError,
  } = useGetStructureOpenedRooms(roomId);

  if (isPending) return <LoadingScreen />;

  if (isError) {
    return <Alert type="danger">{t('webconference.opened.rooms.error')}</Alert>;
  }

  if (openedRooms.length === 0) return null;

  return (
    <section aria-labelledby={headingId} className="w-100 text-start">
      <Heading id={headingId} level="h3" headingStyle="h4" className="mb-12">
        {t('webconference.opened.rooms')}
      </Heading>
      <Table>
        <Table.Thead>
          <Table.Tr>
            <Table.Th scope="col">{t('webconference.user')}</Table.Th>
            <Table.Th scope="col">{t('webconference.room.name')}</Table.Th>
            {canWriteMessage && (
              <Table.Th scope="col">
                <VisuallyHidden>
                  {t('webconference.write-message')}
                </VisuallyHidden>
              </Table.Th>
            )}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {openedRooms.map(({ id, displayName, roomName }) => (
            <Table.Tr key={id}>
              <Table.Td>{displayName}</Table.Td>
              <Table.Td>{roomName}</Table.Td>
              {canWriteMessage && (
                <Table.Td>
                  <a
                    href={getWriteMessageUrl(id)}
                    aria-label={fillIndexedPlaceholders(
                      t('webconference.write-message.to'),
                      [displayName],
                    )}
                  >
                    {t('webconference.write-message')}
                  </a>
                </Table.Td>
              )}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </section>
  );
};
