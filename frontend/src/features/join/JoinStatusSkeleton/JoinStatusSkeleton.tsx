import { Skeleton } from '@edifice.io/react';
import { LoadingLabel } from '~/components/LoadingLabel/LoadingLabel';
import { StatusScreen } from '~/components/StatusScreen/StatusScreen';
import styles from './JoinStatusSkeleton.module.css';

// The join pages that follow (waiting room, join error) open with the same icon, title and text.
export const JoinStatusSkeleton = () => (
  <StatusScreen
    data-testid="join-status-skeleton"
    role="status"
    aria-busy="true"
  >
    <LoadingLabel />
    <Skeleton variant="circle" className={styles.icon} />
    <Skeleton className={styles.title} />
    <Skeleton className={styles.text} />
  </StatusScreen>
);
