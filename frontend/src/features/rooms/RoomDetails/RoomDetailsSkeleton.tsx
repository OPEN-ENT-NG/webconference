import { Flex, Skeleton } from '@edifice.io/react';
import { ButtonBetaSkeleton } from '~/components/ButtonBetaSkeleton/ButtonBetaSkeleton';
import { CopyLinkFieldSkeleton } from '~/components/CopyLinkField/CopyLinkFieldSkeleton';
import styles from './RoomDetails.module.css';

// The rights are still loading: the actions menu, shown to the managers only, is left out.
export const RoomDetailsSkeleton = () => (
  <Flex direction="column" gap="24" className={styles.details}>
    <Flex direction="column" gap="16">
      <div className={styles.summary}>
        <Skeleton className={styles.titleSkeleton} />
        <Skeleton className={styles.metadataSkeleton} />
        <Skeleton variant="pill" className={styles.badgeSkeleton} />
      </div>
      <ButtonBetaSkeleton className={styles.startSkeleton} />
    </Flex>
    <Flex direction="column" gap="16" className={styles.links}>
      <Skeleton className={styles.linksTitleSkeleton} />
      <CopyLinkFieldSkeleton />
    </Flex>
  </Flex>
);
