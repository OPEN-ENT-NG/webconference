import { Flex, Skeleton } from '@edifice.io/react';
import { RoomCardSkeleton } from '~/features/rooms/RoomCard/RoomCardSkeleton';
import { useUserStructures } from '~/hooks/useUserStructures';
import styles from './RoomList.module.css';

const CARDS = [
  { name: '12rem', structure: '10rem' },
  { name: '8rem', structure: '12rem' },
  { name: '16rem', structure: '9rem' },
];

// With several structures, each card names the structure of its room on a second line.
export const RoomListSkeleton = () => {
  const { hasSeveralStructures } = useUserStructures();

  return (
    <Flex direction="column" gap="12">
      <Skeleton className={styles.titleSkeleton} />
      <Flex gap="12" className={`${styles.items} ${styles.itemsSkeleton}`}>
        {CARDS.map(({ name, structure }) => (
          <div key={name} className={styles.item}>
            <RoomCardSkeleton
              nameWidth={name}
              structureWidth={hasSeveralStructures ? structure : undefined}
            />
          </div>
        ))}
      </Flex>
    </Flex>
  );
};
