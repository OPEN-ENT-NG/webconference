import { Flex, Skeleton } from '@edifice.io/react';
import { ButtonBetaSkeleton } from '~/components/ButtonBetaSkeleton/ButtonBetaSkeleton';
import { LoadingLabel } from '~/components/LoadingLabel/LoadingLabel';
import styles from './ShareRoomModal.module.css';

// The share form of the framework while its code loads: title, search field, the table of the
// shares with the owner's row, and the button saving them as a bookmark.
export const ShareResourcesSkeleton = () => (
  <Flex
    data-testid="share-resources-skeleton"
    role="status"
    aria-busy="true"
    direction="column"
    gap="16"
  >
    <LoadingLabel />
    <Skeleton className={styles.titleSkeleton} />
    <Skeleton variant="block" className={styles.searchSkeleton} />
    <Skeleton variant="block" className={styles.tableSkeleton} />
    <ButtonBetaSkeleton className={styles.bookmarkSkeleton} />
  </Flex>
);
