import { Flex, Skeleton } from '@edifice.io/react';
import { RoomCardSkeleton } from '~/features/rooms/RoomCard/RoomCardSkeleton';
import styles from './RoomList.module.css';

const NAME_WIDTHS = ['12rem', '8rem', '16rem'];

export const RoomListSkeleton = () => (
  <Flex direction="column" gap="12">
    <Skeleton className={styles.titleSkeleton} />
    <Flex gap="12" className={`${styles.items} ${styles.itemsSkeleton}`}>
      {NAME_WIDTHS.map((width) => (
        <div key={width} className={styles.item}>
          <RoomCardSkeleton nameWidth={width} />
        </div>
      ))}
    </Flex>
  </Flex>
);
