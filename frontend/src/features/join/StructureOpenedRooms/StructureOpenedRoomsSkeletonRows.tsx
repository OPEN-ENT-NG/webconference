import { Skeleton, Table } from '@edifice.io/react';
import { ButtonBetaSkeleton } from '~/components/ButtonBetaSkeleton/ButtonBetaSkeleton';
import styles from './StructureOpenedRooms.module.css';

const ROWS = [
  { organizer: '14rem', room: '18rem' },
  { organizer: '18rem', room: '12rem' },
  { organizer: '12rem', room: '16rem' },
];

export const StructureOpenedRoomsSkeletonRows = ({
  canWriteMessage,
}: {
  canWriteMessage: boolean;
}) => (
  <>
    {ROWS.map(({ organizer, room }) => (
      <Table.Tr key={organizer}>
        <Table.Td>
          <Skeleton width={organizer} className={styles.cellSkeleton} />
        </Table.Td>
        <Table.Td>
          <Skeleton width={room} className={styles.cellSkeleton} />
        </Table.Td>
        {canWriteMessage && (
          <Table.Td>
            <ButtonBetaSkeleton className={styles.writeSkeleton} />
          </Table.Td>
        )}
      </Table.Tr>
    ))}
  </>
);
