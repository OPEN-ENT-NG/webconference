import { LoadingScreen, Table, VisuallyHidden } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import { StatusScreen } from '~/components/StatusScreen/StatusScreen';
import { useWorkflowRights } from '~/hooks/useWorkflowRights';
import { useGetStructureOpenedRooms } from '~/services/queries/rooms.queries';
import styles from './StructureOpenedRooms.module.css';
import { WriteMessageLink } from './WriteMessageLink';

export const StructureOpenedRooms = ({ roomId }: { roomId: string }) => {
  const { t } = useTranslation('webconference');
  const { canWriteMessage } = useWorkflowRights();
  const {
    data: openedRooms,
    isPending,
    isError,
  } = useGetStructureOpenedRooms(roomId);

  if (isPending) return <LoadingScreen />;

  if (isError) {
    return (
      <StatusScreen.Alert type="danger">
        {t('webconference.opened.rooms.error')}
      </StatusScreen.Alert>
    );
  }

  if (openedRooms.length === 0) return null;

  return (
    <section
      data-testid="structure-opened-rooms"
      aria-label={t('webconference.opened.rooms')}
      className={styles.rooms}
    >
      <Table>
        <Table.Thead>
          <Table.Tr>
            <Table.Th scope="col" className={styles.heading}>
              {t('webconference.opened.rooms.organizer')}
            </Table.Th>
            <Table.Th scope="col" className={styles.heading}>
              {t('webconference.opened.rooms.room')}
            </Table.Th>
            {canWriteMessage && (
              <Table.Th scope="col" className={styles.heading}>
                <VisuallyHidden>
                  {t('webconference.write-message')}
                </VisuallyHidden>
              </Table.Th>
            )}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody data-testid="structure-opened-rooms-rows">
          {openedRooms.map(({ id, displayName, roomName }) => (
            <Table.Tr key={id} data-testid="structure-opened-rooms-row">
              <Table.Td data-testid="structure-opened-rooms-organizer">
                {displayName}
              </Table.Td>
              <Table.Td data-testid="structure-opened-rooms-room">
                {roomName}
              </Table.Td>
              {canWriteMessage && (
                <Table.Td>
                  <WriteMessageLink userId={id} displayName={displayName} />
                </Table.Td>
              )}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </section>
  );
};
